import { routes, type Locale } from '../content/site';
import { services, type Service } from '../content/services';

export function servicePaths(service: Service): Record<Locale, string> {
  return {
    'pt-BR': `/solucoes/${service['pt-BR'].slug}/`,
    en: `/en/solutions/${service.en.slug}/`,
  };
}

export function pathFor(id: string, locale: Locale) {
  const service = services.find(item => item.id === id);
  if (!service) throw new Error('Unknown service ' + id);
  return servicePaths(service)[locale];
}

export const pagePairs = [routes, ...services.map(servicePaths)];
