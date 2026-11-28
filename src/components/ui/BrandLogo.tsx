import { cn } from "cn";
import { BRAND_ASSETS, BRAND_NAME } from "@/lib/brand";

type LogoVariant = "standard" | "icon";
type LogoSize = "sm" | "md" | "lg" | "hero";

export interface BrandLogoProps {
  variant?: LogoVariant;
  size?: LogoSize;
  inverse?: boolean;
  responsive?: boolean;
  label?: string;
  className?: string;
}

function LogoPair({ variant }: { variant: LogoVariant }) {
  return (
    <>
      <img
        className="brand-logo__img brand-logo__img--light"
        src={BRAND_ASSETS[variant].light}
        alt=""
        draggable={false}
      />
      <img
        className="brand-logo__img brand-logo__img--dark"
        src={BRAND_ASSETS[variant].dark}
        alt=""
        draggable={false}
      />
    </>
  );
}

export function BrandLogo({
  variant = "standard",
  size = "hero",
  inverse = false,
  responsive = false,
  label = BRAND_NAME,
  className,
}: BrandLogoProps) {
  return (
    <span
      className={cn("brand-logo", responsive && "brand-logo--responsive", className)}
      data-size={size}
      data-variant={variant}
      data-inverse={inverse || undefined}
      role="img"
      aria-label={label}
    >
      {responsive ? (
        <>
          <span className="brand-logo__full">
            <LogoPair variant={variant} />
          </span>
          <span className="brand-logo__icon">
            <LogoPair variant="icon" />
          </span>
        </>
      ) : (
        <LogoPair variant={variant} />
      )}
    </span>
  );
}
