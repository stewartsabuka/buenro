import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Listing, ListingDocument } from './listing.schema';
import { FilterQuery, Model } from 'mongoose';
import { DEFAULT_PAGE_LIMIT, MAX_PAGE_LIMIT } from '../common/constants';

type QueryParams = {
  q?: string;
  name?: string;
  city?: string;
  country?: string;
  source?: string;
  available?: string;
  minPrice?: string;
  maxPrice?: string;
  priceSegment?: 'low' | 'medium' | 'high';
  page?: string;
  limit?: string;
  sort?: string;
};

@Injectable()
export class ListingService {
  constructor(
    @InjectModel(Listing.name) private model: Model<ListingDocument>,
  ) {}

  async search(params: QueryParams) {
    const {
      q,
      name,
      city,
      country,
      source,
      available,
      minPrice,
      maxPrice,
      priceSegment,
      page = '1',
      limit = '50',
      sort,
    } = params;

    const filter: FilterQuery<ListingDocument> = {};

    if (q) filter.$text = { $search: q };
    if (name) filter.name = new RegExp(this.escape(name), 'i');
    if (city) filter.city = new RegExp(this.escape(city), 'i');
    if (country) filter.country = new RegExp(this.escape(country), 'i');
    if (source) filter.source = new RegExp(this.escape(source), 'i');
    if (priceSegment) filter.priceSegment = priceSegment;
    if (available === 'true' || available === 'false')
      filter.available = available === 'true';

    const price: Record<string, number> = {};
    if (minPrice) price.$gte = Number(minPrice);
    if (maxPrice) price.$lte = Number(maxPrice);
    if (Object.keys(price).length) filter.pricePerNight = price;

    const pageNum = Math.max(1, Number(page) || 1);
    const parsedLimit = parseInt(limit ?? `${DEFAULT_PAGE_LIMIT}`, 10);
    const perPage = Math.min(
      MAX_PAGE_LIMIT,
      Math.max(1, isNaN(parsedLimit) ? DEFAULT_PAGE_LIMIT : parsedLimit),
    );

    const qy = this.model.find(filter).select('-_id -__v -attrs').lean();

    if (sort) {
      const spec: Record<string, 1 | -1> = {};
      sort.split(',').forEach((s) => {
        s = s.trim();
        if (!s) return;
        if (s.startsWith('-')) spec[s.substring(1)] = -1;
        else spec[s] = 1;
      });
      qy.sort(spec);
    } else {
      qy.sort({ _id: -1 });
    }

    qy.skip((pageNum - 1) * perPage).limit(perPage);

    const [items, total] = await Promise.all([
      qy.exec(),
      this.model.countDocuments(filter),
    ]);
    return { page: pageNum, limit: perPage, total, items };
  }

  private escape(s: string) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
}
