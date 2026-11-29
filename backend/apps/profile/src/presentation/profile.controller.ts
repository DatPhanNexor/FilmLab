import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsEmail, IsEnum, IsIn, IsOptional, IsString, IsUrl, MaxLength } from 'class-validator';
import { AuthenticatedActor, UserRole } from '@filmlab/contracts';
import { CurrentUser, Public, Roles, signTestJwt } from '@filmlab/auth';
import { buildPaginatedResponse, PaginationQueryDto } from '@filmlab/common';
import { buildHealthPayload } from '@filmlab/observability';
import { ProfileService } from '../application/profile.service';

export class UpdateMyProfileDto {
  @IsOptional()
  @IsString()
  @MaxLength(150)
  fullName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @IsOptional()
  @IsUrl()
  @MaxLength(500)
  avatarUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @IsOptional()
  @IsIn(['vi', 'en'])
  locale?: string;

  @IsOptional()
  @IsIn(['light', 'dark', 'system'])
  themePref?: string;
}

export class ChangeUserRoleDto {
  @IsEnum(UserRole)
  role!: UserRole;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class ListUsersQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}

export class DevTokenRequestDto {
  @IsEmail()
  email!: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  fullName?: string;
}

@ApiTags('Profiles')
@ApiBearerAuth()
@Controller()
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  /**
   * Local Development / Docker Testing token endpoint ONLY.
   * Strictly disabled unless ALLOW_DEV_JWT_FALLBACK=true AND NODE_ENV !== 'production'.
   * Resolves role authoritatively from profiles.profiles (defaults to CUSTOMER — never self-elevates).
   */
  @Public()
  @Post('api/v1/auth/dev-token')
  @ApiOperation({ summary: 'Issue signed dev JWT for local non-production testing (requires ALLOW_DEV_JWT_FALLBACK=true)' })
  async issueDevToken(@Body() dto: DevTokenRequestDto) {
    if (process.env.NODE_ENV === 'production' || process.env.ALLOW_DEV_JWT_FALLBACK !== 'true') {
      throw new ForbiddenException('Dev token endpoint is disabled in this environment');
    }
    const { items } = await this.profileService.listUsers({ page: 1, limit: 5, search: dto.email });
    const existing = items.find((p) => p.email.toLowerCase() === dto.email.toLowerCase());
    const userId = existing?.id ?? crypto.randomUUID();
    const profile = existing ?? (await this.profileService.getOrCreateMyProfile({
      userId,
      email: dto.email,
      fullName: dto.fullName || dto.email.split('@')[0],
      role: UserRole.CUSTOMER,
    }));

    const signingKey =
      process.env.SUPABASE_JWT_SECRET && !process.env.SUPABASE_JWT_SECRET.startsWith('CHANGE_ME')
        ? process.env.SUPABASE_JWT_SECRET
        : process.env.INTERNAL_SERVICE_SECRET || 'filmlab-local-internal-secret-32chars';

    const accessToken = await signTestJwt(
      { userId: profile.id, email: profile.email, role: profile.role, fullName: profile.fullName },
      signingKey,
      '8h',
    );
    return { accessToken, tokenType: 'Bearer', mode: 'LOCAL_DEV_AUTH', user: profile };
  }

  @Public()
  @Get('health')
  @ApiOperation({ summary: 'Profile service liveness & dependency health' })
  async health() {
    const db = await this.profileService.healthCheck();
    return buildHealthPayload('profile', { database: { status: db } });
  }

  @Public()
  @Get('ready')
  async ready() {
    const db = await this.profileService.healthCheck();
    return buildHealthPayload('profile', { database: { status: db } });
  }

  @Get('api/v1/profiles/me')
  @ApiOperation({ summary: 'Get authenticated user profile' })
  async getMe(@CurrentUser() actor: AuthenticatedActor) {
    return this.profileService.getOrCreateMyProfile(actor);
  }

  @Put('api/v1/profiles/me')
  @ApiOperation({ summary: 'Update authenticated user profile (non-role fields only)' })
  async updateMe(
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: UpdateMyProfileDto,
  ) {
    return this.profileService.updateMyProfile(actor, dto);
  }

  @Get('api/v1/profiles/:id')
  @ApiOperation({ summary: 'Get profile by user ID (self or ADMIN only)' })
  async getById(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthenticatedActor,
  ) {
    return this.profileService.getProfileById(id, actor);
  }

  @Get('api/v1/admin/users')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'List users (ADMIN only)' })
  async listUsers(@Query() query: ListUsersQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const { items, total } = await this.profileService.listUsers({
      page,
      limit,
      role: query.role,
      search: query.search,
    });
    return buildPaginatedResponse(items, total, page, limit);
  }

  @Patch('api/v1/admin/users/:id/role')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Assign user role (ADMIN only, audit logged)' })
  async changeRole(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ChangeUserRoleDto,
    @CurrentUser() actor: AuthenticatedActor,
  ) {
    return this.profileService.changeUserRole(id, dto.role, actor, dto.reason);
  }
}
