import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsNotEmpty, IsString, Min } from 'class-validator';

export class CreateInventoryAdjustmentDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  warehouseId: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  productId: string;

  @ApiProperty({ description: 'New absolute quantity after adjustment' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  adjustedQuantity: number;

  @ApiProperty({ example: 'Damaged goods after stock take' })
  @IsString()
  @IsNotEmpty()
  reason: string;
}
