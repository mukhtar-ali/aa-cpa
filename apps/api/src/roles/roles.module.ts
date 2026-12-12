import { Module } from '@nestjs/common';
import { RoleConversionService } from './role-conversion.service';

@Module({
    providers: [RoleConversionService],
    exports: [RoleConversionService],
})
export class RolesModule {}
