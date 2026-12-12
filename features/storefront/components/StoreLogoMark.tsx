import { keystoneContext } from '@/features/keystone/context';
import { DEFAULT_STORE_LOGO_COLOR, DEFAULT_STORE_LOGO_ICON } from '@/features/platform/store-settings/lib/store-logo';

// The tutor's mark as E-commerce's storefront header renders it (modules/layout/components/logo): the saved logo and hue.
// On a tutor's own page (slug) it is that tutor's mark; on `/` it is the home tutor's, chosen as homeTutor chooses.
export async function StoreLogoMark({ slug, className }: { slug?: string | null; className?: string }) {
  const prisma = keystoneContext.prisma as any;
  const select = { logoIcon: true, logoColor: true };
  const row = await (slug
    ? prisma.tutorProfile.findUnique({ where: { slug }, select })
    : prisma.tutorProfile.findFirst({ where: { bookingOpen: true }, orderBy: { createdAt: 'asc' }, select }).then((r: any) => r ?? prisma.tutorProfile.findFirst({ orderBy: { createdAt: 'asc' }, select }))
  ).catch(() => null);
  return (
    <div
      dangerouslySetInnerHTML={{ __html: row?.logoIcon || DEFAULT_STORE_LOGO_ICON }}
      style={{ filter: `hue-rotate(${row?.logoColor || DEFAULT_STORE_LOGO_COLOR}deg)` }}
      className={`${className ?? ''} [&>svg]:block [&>svg]:h-full [&>svg]:w-full`}
      data-testid="store-logo-mark"
    />
  );
}
