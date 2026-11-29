import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { AuthenticatedActor, FilmJobStage, UserRole } from '@filmlab/contracts';
import { CurrentUser, Public, Roles } from '@filmlab/auth';
import { buildHealthPayload } from '@filmlab/observability';
import { WorkflowService } from '../application/workflow.service';

export class AdvanceJobStageDto {
  @IsEnum(FilmJobStage)
  stage!: FilmJobStage;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class LabWorkflowQueryDto {
  @IsOptional()
  @IsEnum(FilmJobStage)
  stage?: FilmJobStage;
}

@ApiTags('Workflows')
@ApiBearerAuth()
@Controller()
export class WorkflowController {
  constructor(private readonly workflowService: WorkflowService) {}

  @Public()
  @Get('health')
  async health() {
    const checks = await this.workflowService.healthCheck();
    return buildHealthPayload('workflow', checks);
  }

  @Public()
  @Get('ready')
  async ready() {
    const checks = await this.workflowService.healthCheck();
    return buildHealthPayload('workflow', checks);
  }

  @Get('api/v1/workflows/orders/:orderId')
  @ApiOperation({ summary: 'Get all film processing jobs for an order' })
  async getOrderWorkflow(
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @CurrentUser() actor: AuthenticatedActor,
  ) {
    return this.workflowService.getJobsForOrder(orderId, actor);
  }

  @Get('api/v1/workflows/jobs/:jobId/history')
  @ApiOperation({ summary: 'Get stage transition timeline for a film job' })
  async getJobHistory(
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @CurrentUser() actor: AuthenticatedActor,
  ) {
    return this.workflowService.getJobHistory(jobId, actor);
  }

  @Patch('api/v1/workflows/jobs/:jobId/stage')
  @Roles(UserRole.LAB_OWNER, UserRole.STAFF, UserRole.ADMIN)
  @ApiOperation({ summary: 'Advance a film job along the strict 8-stage darkroom state machine' })
  async advanceStage(
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @CurrentUser() actor: AuthenticatedActor,
    @Body() dto: AdvanceJobStageDto,
  ) {
    return this.workflowService.advanceJobStage(jobId, dto.stage, actor, dto.note);
  }

  @Get('api/v1/workflows/lab/:labId')
  @Roles(UserRole.LAB_OWNER, UserRole.STAFF, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get Kanban film jobs board for an authorized Film Lab' })
  async getLabWorkflow(
    @Param('labId', ParseUUIDPipe) labId: string,
    @Query() query: LabWorkflowQueryDto,
    @CurrentUser() actor: AuthenticatedActor,
  ) {
    return this.workflowService.getLabWorkflow(labId, actor, query.stage);
  }
}
