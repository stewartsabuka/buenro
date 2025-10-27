import { Controller, Get, Query } from '@nestjs/common';
import { ListingService } from './listing.service';

@Controller('listing')
export class ListingController {
  constructor(private readonly service: ListingService) {}

  @Get()
  search(@Query() query: any) {
    return this.service.search(query);
  }
}
