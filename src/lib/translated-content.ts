import type { ImageRef, Item, Portfolio, Profile, Settings, Testimonial } from './types';

export function englishImage(image?: ImageRef | null): ImageRef | null {
  return image ? { ...image, alt: image.alt_en || image.alt } : null;
}

function englishItem(item: Item): Item {
  const { english } = item;
  return {
    ...item,
    title: english?.title || item.title,
    description: english?.description || item.description,
    details: english?.details || item.details,
    technologies: english?.technologies?.length ? english.technologies : item.technologies,
    image: englishImage(item.image),
    qris: englishImage(item.qris),
    gallery: item.gallery?.map(image => englishImage(image) ?? image),
  };
}

function englishProfile(profile: Profile): Profile {
  const { english } = profile;
  return {
    ...profile,
    name: english?.name || profile.name,
    location: english?.location || profile.location,
    description: english?.description || profile.description,
    experience: english?.experience || profile.experience,
    availability: english?.availability || profile.availability,
    skills: english?.skills?.length ? english.skills : profile.skills,
    history: english?.history?.length ? english.history : profile.history,
    photo: englishImage(profile.photo),
  };
}

function englishSettings(settings: Settings): Settings {
  return {
    ...settings,
    featured_title: settings.english?.featured_title || settings.featured_title,
    brand: settings.english?.brand || settings.brand,
    seo_title: settings.english?.seo_title || settings.seo_title,
    seo_description: settings.english?.seo_description || settings.seo_description,
    logo: englishImage(settings.logo),
  };
}

function englishTestimonial(testimonial: Testimonial): Testimonial {
  return {
    ...testimonial,
    role: testimonial.english?.role || testimonial.role,
    review: testimonial.english?.review || testimonial.review,
    image: englishImage(testimonial.image),
  };
}

export function englishPortfolio(portfolio: Portfolio): Portfolio {
  return {
    ...portfolio,
    settings: englishSettings(portfolio.settings),
    profile: englishProfile(portfolio.profile),
    items: portfolio.items.map(englishItem),
    testimonials: portfolio.testimonials.map(englishTestimonial),
  };
}
