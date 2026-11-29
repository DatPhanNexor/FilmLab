import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { AuthenticatedActor, DeliveryMethod, OrderStatus, UserRole } from '@filmlab/contracts';
import { CurrentUser, Public, Roles } from '@filmlab/auth';
import { buildPaginatedResponse, PaginationQueryDto } from '@filmlab/common';
import { buildHealthPayload } from '@filmlab/observability';
import { OrderService } from '../application/order.service';

export class CreateOrderItemDto {
  @IsUUID()
  labServiceId!: string;

  @IsString()
  @MaxLength(100)
  filmStock!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  quantity?: number;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  rollLabel?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class CreateOrderDto {
  @IsUUID()
  labId!: string;

  @IsEnum(DeliveryMethod)
  deliveryMethod!: DeliveryMethod;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  pickupAddress?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  items!: CreateOrderItemDto[];
}

export class OrderActionReasonDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class ListLabOrdersQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsUUID()
  labId?: string;

  @IsOptional()
  @IsEnum(OrderStatus)
  status?: OrderStatus;
}

@ApiTags('Orders')
@ApiBearerAuth()
@Controller()
export class OrderController {
  constructor(private readonly orderService: OrderService) {}

  @Public()
  @Get('health')
  async health() {
    const checks = await this.orderService.healthCheck();
    return buildHealthPayload('order', checks);
  }

  @Public()
  @Get('ready')
  async ready() {
    const checks = await this.orderService.healthCheck();
    return buildHealthPayload('order', checks);
  }

  @Post('api/v1/orders')
  @ApiHeader({ name: 'idempotency-key', required: false })
  @ApiOperation({ summary: 'Create film processing order (server-side price validation & snapshot)' })
  async createOrder(
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: CreateOrderDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.orderService.createOrder(actor, {
      ...dto,
      idempotencyKey: idempotencyKey?.trim() || undefined,
    });
  }

  @Get('api/v1/orders/my')
  @ApiOperation({ summary: 'List authenticated customer orders' })
  async getMyOrders(
    @CurrentUser() actor: AuthenticatedActor,
    @Query() query: PaginationQueryDto,
  ) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const { items, total } = await this.orderService.getMyOrders(actor, page, limit);
    return buildPaginatedResponse(items, total, page, limit);
  }

  @Get('api/v1/lab/orders')
  @Roles(UserRole.LAB_OWNER, UserRole.STAFF, UserRole.ADMIN)
  @ApiOperation({ summary: 'List orders for authorized Film Lab(s)' })
  async getLabOrders(
    @CurrentUser() actor: AuthenticatedActor,
    @Query() query: ListLabOrdersQueryDto,
  ) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const { items, total } = await this.orderService.getLabOrders(actor, {
      page,
      limit,
      labId: query.labId,
      status: query.status,
    });
    return buildPaginatedResponse(items, total, page, limit);
  }

  @Get('api/v1/orders/:id')
  @ApiOperation({ summary: 'Get order details (owner, assigned lab member, or ADMIN)' })
  async getOrderById(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthenticatedActor,
  ) {
    return this.orderService.getOrderById(id, actor);
  }

  @Patch('api/v1/orders/:id/confirm')
  @Roles(UserRole.LAB_OWNER, UserRole.STAFF, UserRole.ADMIN)
  @ApiOperation({ summary: 'Confirm PENDING order and publish order.confirmed.v1' })
  async confirmOrder(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: OrderActionReasonDto,
  ) {
    return this.orderService.confirmOrder(id, actor, dto?.reason);
  }

  @Patch('api/v1/orders/:id/reject')
  @Roles(UserRole.LAB_OWNER, UserRole.STAFF, UserRole.ADMIN)
  @ApiOperation({ summary: 'Reject PENDING order' })
  async rejectOrder(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: OrderActionReasonDto,
  ) {
    return this.orderService.rejectOrder(id, actor, dto?.reason);
  }

  @Patch('api/v1/orders/:id/cancel')
  @ApiOperation({ summary: 'Cancel PENDING order (customer owner, lab owner, or ADMIN)' })
  async cancelOrder(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: OrderActionReasonDto,
  ) {
    return this.orderService.cancelOrder(id, actor, dto?.reason);
  }
}
