import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { AuthenticatedActor, LabStaffRole, LabStatus, UserRole } from '@filmlab/contracts';
import { CurrentUser, Public, Roles, verifyInternalServiceToken } from '@filmlab/auth';
import { buildPaginatedResponse, PaginationQueryDto } from '@filmlab/common';
import { buildHealthPayload } from '@filmlab/observability';
import { LabService } from '../application/lab.service';

export class ListLabsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @IsOptional()
  @IsIn(['35mm', '120', '110', '4x5'])
  filmFormat?: string;

  @IsOptional()
  @IsIn(['C-41', 'B&W', 'ECN-2', 'E-6'])
  processType?: string;

  @IsOptional()
  @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : undefined))
  @IsBoolean()
  supportsPickup?: boolean;

  @IsOptional()
  @IsEnum(LabStatus)
  status?: LabStatus;

  @IsOptional()
  @IsIn(['rating', 'turnaround', 'name', 'nearest'])
  sortBy?: 'rating' | 'turnaround' | 'name' | 'nearest';

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  lng?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(500)
  radiusKm?: number;

  @IsOptional()
  @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : undefined))
  @IsBoolean()
  includeServices?: boolean;
}

export class CreateLabDto {
  @IsString()
  @MaxLength(180)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @IsString()
  @MaxLength(100)
  city!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  district?: string;

  @IsString()
  @MaxLength(300)
  address!: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number;

  @IsOptional()
  @IsIn(['PARTNER', 'DIRECTORY_ONLY'])
  directoryType?: 'PARTNER' | 'DIRECTORY_ONLY';

  @IsOptional()
  @IsUrl({ require_protocol: true })
  @MaxLength(500)
  sourceUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  supportedFormats!: string[];

  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  supportedProcesses!: string[];

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(720)
  avgTurnaroundHours?: number;

  @IsOptional()
  @IsBoolean()
  supportsPickup?: boolean;
}

export class UpdateLabDto {
  @IsOptional()
  @IsString()
  @MaxLength(180)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  district?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  address?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number;

  @IsOptional()
  @IsIn(['PARTNER', 'DIRECTORY_ONLY'])
  directoryType?: 'PARTNER' | 'DIRECTORY_ONLY';

  @IsOptional()
  @IsUrl({ require_protocol: true })
  @MaxLength(500)
  sourceUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  supportedFormats?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  supportedProcesses?: string[];

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(720)
  avgTurnaroundHours?: number;

  @IsOptional()
  @IsBoolean()
  supportsPickup?: boolean;
}

export class CreateLabServiceDto {
  @IsString()
  @MaxLength(180)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsIn(['35mm', '120', '110', '4x5'])
  filmFormat!: string;

  @IsIn(['C-41', 'B&W', 'ECN-2', 'E-6'])
  processType!: string;

  @IsIn(['STANDARD', 'HIGH_RES', 'TIFF_PRO', 'DEV_ONLY'])
  scanResolution!: string;

  @IsOptional()
  @IsIn(['NONE', '4X6_MATTE', '4X6_GLOSSY', 'CONTACT_SHEET'])
  printOption?: string;

  @Type(() => Number)
  @IsInt()
  @Min(1000)
  @Max(50_000_000)
  priceVnd!: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(720)
  turnaroundHours?: number;
}

export class UpdateLabServiceDto {
  @IsOptional()
  @IsString()
  @MaxLength(180)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsIn(['35mm', '120', '110', '4x5'])
  filmFormat?: string;

  @IsOptional()
  @IsIn(['C-41', 'B&W', 'ECN-2', 'E-6'])
  processType?: string;

  @IsOptional()
  @IsIn(['STANDARD', 'HIGH_RES', 'TIFF_PRO', 'DEV_ONLY'])
  scanResolution?: string;

  @IsOptional()
  @IsIn(['NONE', '4X6_MATTE', '4X6_GLOSSY', 'CONTACT_SHEET'])
  printOption?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1000)
  @Max(50_000_000)
  priceVnd?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(720)
  turnaroundHours?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class ApproveLabDto {
  @IsIn([LabStatus.APPROVED, LabStatus.REJECTED])
  status!: LabStatus.APPROVED | LabStatus.REJECTED;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  rejectionReason?: string;
}

export class AddStaffDto {
  @IsUUID()
  userId!: string;

  @IsOptional()
  @IsEnum(LabStaffRole)
  staffRole?: LabStaffRole;
}

export class ValidateServicesDto {
  @IsArray()
  @ArrayNotEmpty()
  @IsUUID('4', { each: true })
  serviceIds!: string[];
}

export const INTERNAL_SECRET_TOKEN = 'LAB_INTERNAL_SECRET';

@ApiTags('Labs')
@Controller()
export class LabController {
  constructor(
    private readonly labService: LabService,
    @Inject(INTERNAL_SECRET_TOKEN) private readonly internalSecret: string,
  ) {}

  private assertInternalCaller(token: string | undefined) {
    if (!verifyInternalServiceToken(token, this.internalSecret)) {
      throw new UnauthorizedException('Invalid internal service token');
    }
  }

  @Public()
  @Get('health')
  async health() {
    const db = await this.labService.healthCheck();
    return buildHealthPayload('lab', { database: { status: db } });
  }

  @Public()
  @Get('ready')
  async ready() {
    const db = await this.labService.healthCheck();
    return buildHealthPayload('lab', { database: { status: db } });
  }

  @Public()
  @Get('api/v1/labs')
  @ApiOperation({ summary: 'Discover approved Film Labs with filtering and sorting' })
  async listLabs(
    @Query() query: ListLabsQueryDto,
    @Req() req: { user?: AuthenticatedActor },
  ) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const { items, total } = await this.labService.listLabs(
      {
        page,
        limit,
        city: query.city,
        search: query.search,
        filmFormat: query.filmFormat,
        processType: query.processType,
        supportsPickup: query.supportsPickup,
        status: query.status,
        sortBy: query.sortBy,
        lat: query.lat,
        lng: query.lng,
        radiusKm: query.radiusKm,
        includeServices: query.includeServices,
      },
      req.user,
    );
    return buildPaginatedResponse(items, total, page, limit);
  }

  @Public()
  @Get('api/v1/labs/:id')
  @ApiOperation({ summary: 'Get Film Lab details and service pricing' })
  async getLab(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: { user?: AuthenticatedActor },
  ) {
    return this.labService.getLabDetails(id, req.user);
  }

  @ApiBearerAuth()
  @Post('api/v1/labs')
  @Roles(UserRole.LAB_OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Register a new Film Lab (starts in PENDING_APPROVAL)' })
  async createLab(@CurrentUser() actor: AuthenticatedActor, @Body() dto: CreateLabDto) {
    return this.labService.createLab(actor, dto);
  }

  @ApiBearerAuth()
  @Patch('api/v1/labs/:id')
  @Roles(UserRole.LAB_OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Update Film Lab profile (Owner or ADMIN only)' })
  async updateLab(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: UpdateLabDto,
  ) {
    return this.labService.updateLab(id, actor, dto);
  }

  @Public()
  @Get('api/v1/labs/:id/services')
  @ApiOperation({ summary: 'List services and pricing for a Film Lab' })
  async listServices(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: { user?: AuthenticatedActor },
  ) {
    return this.labService.listServices(id, req.user);
  }

  @ApiBearerAuth()
  @Post('api/v1/labs/:id/services')
  @Roles(UserRole.LAB_OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Create service package for Film Lab' })
  async createService(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: CreateLabServiceDto,
  ) {
    return this.labService.createService(id, actor, dto);
  }

  @ApiBearerAuth()
  @Patch('api/v1/labs/:id/services/:serviceId')
  @Roles(UserRole.LAB_OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Update service package for Film Lab' })
  async updateService(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('serviceId', ParseUUIDPipe) serviceId: string,
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: UpdateLabServiceDto,
  ) {
    return this.labService.updateService(id, serviceId, actor, dto);
  }

  @ApiBearerAuth()
  @Get('api/v1/labs/:id/staff')
  @Roles(UserRole.LAB_OWNER, UserRole.STAFF, UserRole.ADMIN)
  @ApiOperation({ summary: 'List staff assigned to Film Lab' })
  async listStaff(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthenticatedActor,
  ) {
    return this.labService.listStaff(id, actor);
  }

  @ApiBearerAuth()
  @Post('api/v1/labs/:id/staff')
  @Roles(UserRole.LAB_OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Assign staff member to Film Lab' })
  async addStaff(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: AddStaffDto,
  ) {
    return this.labService.addStaff(id, actor, dto.userId, dto.staffRole);
  }

  @ApiBearerAuth()
  @Delete('api/v1/labs/:id/staff/:userId')
  @Roles(UserRole.LAB_OWNER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Remove staff member from Film Lab' })
  async removeStaff(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @CurrentUser() actor: AuthenticatedActor,
  ) {
    return this.labService.removeStaff(id, actor, userId);
  }

  @ApiBearerAuth()
  @Patch('api/v1/admin/labs/:id/approve')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Approve or reject a Film Lab (ADMIN only)' })
  async approveLab(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: ApproveLabDto,
  ) {
    return this.labService.approveLab(id, actor, dto);
  }

  // --- Internal service-to-service endpoints (HMAC protected) ---
  @Public()
  @Post('internal/labs/:labId/services/validate')
  async internalValidateServices(
    @Param('labId', ParseUUIDPipe) labId: string,
    @Body() dto: ValidateServicesDto,
    @Headers('x-internal-service-token') token?: string,
  ) {
    this.assertInternalCaller(token);
    return this.labService.validateServicesForOrder(labId, dto.serviceIds);
  }

  @Public()
  @Get('internal/labs/:labId/membership/:userId')
  async internalCheckMembership(
    @Param('labId', ParseUUIDPipe) labId: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Headers('x-internal-service-token') token?: string,
  ) {
    this.assertInternalCaller(token);
    return this.labService.checkMembership(labId, userId);
  }

  @Public()
  @Get('internal/users/:userId/labs')
  async internalUserLabs(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Headers('x-internal-service-token') token?: string,
  ) {
    this.assertInternalCaller(token);
    return this.labService.getUserLabs(userId);
  }
}
