import { sprite, version } from '../../lib/integrations';

export const getStaticPaths = () => [{ params: { version } }];

export const GET = () => new Response(sprite, {
  headers: { 'Content-Type': 'image/svg+xml' },
});
