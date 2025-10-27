import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as M } from 'mongoose';

export type ListingDocument = Listing & Document;

@Schema({ timestamps: true })
export class Listing {
  @Prop({ required: true, index: true }) source: string;
  @Prop({ required: true, index: true, unique: true }) id: string;

  @Prop({ index: true }) name?: string;
  @Prop({ index: true }) country?: string;
  @Prop({ index: true }) city?: string;

  @Prop({ index: true }) available?: boolean;
  @Prop({ index: true, min: 0 }) pricePerNight?: number;
  @Prop({ index: true, enum: ['low', 'medium', 'high'], required: false })
  priceSegment?: 'low' | 'medium' | 'high';

  @Prop({ type: M.Types.Mixed }) attrs?: Record<string, unknown>;
}

export const ListingSchema = SchemaFactory.createForClass(Listing);
