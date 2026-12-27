export const categories = {
  physical: 'Produk Fisik',
  digital: 'Produk Digital',
  service: 'Layanan Jasa',
} as const;

export type Category = keyof typeof categories;
export type Status = 'draft' | 'published';
export const tones = { royal: 'Biru Royal', slate: 'Biru Slate', sky: 'Biru Langit' } as const;
export type Tone = keyof typeof tones;
export type ImageRef = { id: number; url: string; alt: string; alt_en?: string; mime: string };
export type Media = ImageRef & {
  name: string; size: number; width: number; height: number; usage: number; created_at: string;
};
export type OrderMode = 'whatsapp' | 'consultation' | 'qris' | 'sumopod';
export type DemoAccount = { label: string; username: string; password: string };
export type Item = {
  digital_delivery?: boolean;
  show_in_slider?: boolean; slider_order?: number;
  show_in_catalog?: boolean; catalog_order?: number;
  demo_access?: 'direct' | 'email'; demo_accounts?: DemoAccount[]; demo_email_available?: boolean;
  id: number; title: string; category: Category; description: string; details: string;
  discount_price?: number | null; hide_price?: boolean; order_mode?: OrderMode;
  order_whatsapp?: string; order_message?: string; qris?: ImageRef | null; gallery?: ImageRef[];
  technologies?: string[]; demo_url?: string; demo_username?: string; demo_password?: string;
  english?: Partial<Pick<Item, 'title' | 'description' | 'details' | 'technologies' | 'order_message'>>;
  price: number; status: Status; media_id: number | null; image: ImageRef | null; created_at: string;
};
export type Testimonial = {
  id: number; name: string; role: string; rating: number; review: string; status: Status;
  media_id: number | null; image: ImageRef | null; created_at: string;
  english?: Partial<Pick<Testimonial, 'role' | 'review'>>;
};
export type Socials = Partial<Record<'instagram' | 'youtube' | 'tiktok' | 'linkedin' | 'github', string>>;
export type Profile = {
  name: string; description: string; location: string; experience: string; availability: string;
  skills: string[]; history: { title: string; period: string }[]; socials: Socials;
  photo_id: number | null; photo: ImageRef | null;
  english?: Partial<Pick<Profile, 'name' | 'description' | 'location' | 'experience' | 'availability' | 'skills' | 'history'>>;
};
export type Settings = {
  featured_title?: string;
  brand: string; whatsapp: string; email: string; socials: Socials; seo_title: string;
  seo_description: string; animation: boolean; tone: Tone; slider_interval: number;
  logo_id: number | null; logo: ImageRef | null;
  english?: Partial<Pick<Settings, 'brand' | 'seo_title' | 'seo_description' | 'featured_title'>>;
};
export type Featured = { item_id: number; active: boolean };
export type Portfolio = {
  settings: Settings; profile: Profile; items: Item[]; featured: number[]; testimonials: Testimonial[];
};
export type AdminUser = { id: number; username: string; email: string };
export type Session = { user: AdminUser | null; csrf: string };
export type Audit = {
  id: number; actor: string; action: string; entity: string; label: string; created_at: string;
};
export type PageResult<T> = { rows: T[]; total: number; page: number; pages: number };
export type Dashboard = {
  counts: { items: number; categories: number; physical: number; digital: number; service: number; testimonials: number; media: number };
  items: Item[]; testimonials: Testimonial[];
  activity: { month: string; count: number }[];
};
