interface RawSource {
  id: string;
  name?: string;
  address?: {
    country?: string;
    city?: string;
  };
  city?: string;
  isAvailable?: boolean;
  availability?: boolean;
  priceForNight?: number;
  pricePerNight?: number;
  priceSegment?: 'low' | 'medium' | 'high';
  [key: string]: unknown;
}

export type CanonicalListing = {
  source: string;
  id: string;
  name?: string;
  country?: string;
  city?: string;
  available?: boolean;
  pricePerNight?: number;
  priceSegment?: 'low' | 'medium' | 'high';
  attrs?: Record<string, unknown>;
};

export type Adapter = (raw: any) => CanonicalListing | null;

export const source1Adapter: Adapter = (raw: RawSource) => {
  if (!raw?.id) return null;
  return {
    source: 'source1',
    id: String(raw.id),
    name: raw.name,
    country: raw.address?.country,
    city: raw.address?.city,
    available: Boolean(raw.isAvailable),
    pricePerNight: Number(raw.priceForNight),
    attrs: raw as unknown as Record<string, unknown>,
  };
};

export const source2Adapter: Adapter = (raw: RawSource) => {
  if (!raw?.id) return null;
  return {
    source: 'source2',
    id: String(raw.id),
    name: undefined,
    city: raw.city,
    available: Boolean(raw.availability),
    pricePerNight: Number(raw.pricePerNight),
    priceSegment: raw.priceSegment,
    attrs: raw as unknown as Record<string, unknown>,
  };
};

interface SourceConfig {
  name: string;
  url: string;
  adapter: Adapter;
}

export const SOURCES: SourceConfig[] = [
  {
    name: 'source1',
    url: process.env.SOURCE1_URL ?? '',
    adapter: source1Adapter,
  },
  {
    name: 'source2',
    url: process.env.SOURCE2_URL ?? '',
    adapter: source2Adapter,
  },
];
