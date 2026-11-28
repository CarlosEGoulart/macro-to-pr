import 'reflect-metadata';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsUUID, IsEnum, IsOptional, IsInt, IsArray, ValidateNested, IsNotEmpty } from 'class-validator';
import { Type } from 'class-transformer';
import { TaskPlanStatus, TaskStatus } from '../../../generated/prisma/client.js';

export class TaskDependencyResponseDto {
  @ApiProperty()
  @IsUUID()
  dependsOnTaskId: string;
}

export class TaskResponseDto {
  @ApiProperty()
  @IsUUID()
  id: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  description: string;

  @ApiProperty()
  @IsUUID()
  demandId: string;

  @ApiProperty()
  @IsUUID()
  planId: string;

  @ApiProperty({ enum: TaskStatus })
  @IsEnum(TaskStatus)
  status: TaskStatus;

  @ApiProperty()
  @IsInt()
  order: number;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  @ApiProperty({ type: [TaskDependencyResponseDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TaskDependencyResponseDto)
  dependencies: TaskDependencyResponseDto[];
}

export class TaskPlanResponseDto {
  @ApiProperty()
  @IsUUID()
  id: string;

  @ApiProperty()
  @IsUUID()
  demandId: string;

  @ApiProperty({ enum: TaskPlanStatus })
  @IsEnum(TaskPlanStatus)
  status: TaskPlanStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  rejectionReason?: string;

  @ApiPropertyOptional()
  @IsOptional()
  approvedAt?: Date;

  @ApiPropertyOptional()
  @IsOptional()
  rejectedAt?: Date;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  @ApiProperty({ type: [TaskResponseDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TaskResponseDto)
  tasks: TaskResponseDto[];
}

export class GeneratePlanResponseDto {
  @ApiProperty({ type: TaskPlanResponseDto })
  @ValidateNested()
  @Type(() => TaskPlanResponseDto)
  plan: TaskPlanResponseDto;
}

export class ApprovePlanResponseDto {
  @ApiProperty({ type: TaskPlanResponseDto })
  @ValidateNested()
  @Type(() => TaskPlanResponseDto)
  plan: TaskPlanResponseDto;
}

export class RejectPlanDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  rejectionReason: string;
}

export class RejectPlanResponseDto {
  @ApiProperty({ type: TaskPlanResponseDto })
  @ValidateNested()
  @Type(() => TaskPlanResponseDto)
  plan: TaskPlanResponseDto;
}
