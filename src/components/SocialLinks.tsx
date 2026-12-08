import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { Facebook, Instagram, Youtube, type LucideIcon } from 'lucide-react';
import { CLINIC_INFO, getValidSocialLinks, type SocialLink } from '../data/clinic';

interface SocialLinksProps {
  variant: 'light' | 'dark';
  className?: string;
}

const SOCIAL_ICONS: Record<SocialLink['id'], LucideIcon> = {
  facebook: Facebook,
  instagram: Instagram,
  youtube: Youtube,
};

export function SocialLinks({ variant, className = '' }: SocialLinksProps) {
  const validLinks = getValidSocialLinks();
  const [pressingId, setPressingId] = useState<SocialLink['id'] | null>(null);
  const redirectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
        redirectTimerRef.current = null;
      }
    };
  }, []);

  const handleLinkClick = useCallback(
    (event: MouseEvent<HTMLAnchorElement>, link: SocialLink) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        return;
      }

      event.preventDefault();
      if (pressingId === link.id) return;

      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
      }

      setPressingId(link.id);
      redirectTimerRef.current = window.setTimeout(() => {
        redirectTimerRef.current = null;
        setPressingId(null);

        const tempLink = document.createElement('a');
        tempLink.href = link.url;
        tempLink.target = '_blank';
        tempLink.rel = 'noopener noreferrer';
        tempLink.style.display = 'none';
        document.body.appendChild(tempLink);
        tempLink.click();
        tempLink.remove();
      }, 290);
    },
    [pressingId],
  );

  if (validLinks.length === 0) return null;

  const baseLinkClasses =
    variant === 'light'
      ? 'inline-flex items-center justify-center w-11 h-11 min-w-[44px] min-h-[44px] rounded-full border border-outline-variant bg-surface-container-lowest text-primary-container shadow-[0_2px_6px_rgba(7,94,99,0.12),inset_0_1px_0_rgba(255,255,255,0.9)] hover:border-primary-container transition-colors duration-state-change shrink-0'
      : 'inline-flex items-center justify-center w-11 h-11 min-w-[44px] min-h-[44px] rounded-full border border-on-primary/30 bg-black/15 text-on-primary-container shadow-[0_2px_6px_rgba(3,34,37,0.22),inset_0_1px_0_rgba(255,255,255,0.2)] hover:bg-black/25 hover:border-secondary-container/70 focus-visible:outline-3 focus-visible:outline-secondary-container focus-visible:outline-offset-3 transition-colors duration-state-change shrink-0';

  const pressingClass =
    variant === 'light' ? 'social-btn-pressing-light' : 'modal-close-btn-pressing';

  return (
    <div className={`flex flex-wrap items-center gap-2.5 ${className}`.trim()}>
      {validLinks.map((link) => {
        const Icon = SOCIAL_ICONS[link.id];
        const isPressing = pressingId === link.id;
        return (
          <a
            key={link.id}
            data-custom-press="true"
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(event) => handleLinkClick(event, link)}
            aria-label={`${CLINIC_INFO.clinicName} on ${link.label} (opens in a new tab)`}
            className={`${baseLinkClasses}${isPressing ? ` ${pressingClass}` : ''}`}
          >
            <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
          </a>
        );
      })}
    </div>
  );
}
