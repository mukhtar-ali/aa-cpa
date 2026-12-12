import { Module } from '@nestjs/common';
import { RoleConversionService } from './role-conversion.service';
import { RolesController } from './roles.controller';
import { RolesService } from './roles.service';

@Module({
    controllers: [RolesController],
    providers: [RoleConversionService, RolesService],
    exports: [RoleConversionService],
})
export class RolesModule {}
