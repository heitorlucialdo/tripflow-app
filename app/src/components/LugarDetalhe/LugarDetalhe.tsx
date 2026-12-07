import { useEffect, useState } from "react";
import { Icon } from "../Icon";
import { Sheet } from "../Sheet/Sheet";
import { CATEGORY_INFO, costLabel } from "../RoteiroViagem/RoteiroViagem";
import { placeDetails, type PlaceDetails } from "../../lib/places";
import type { PlaceCandidate } from "../../lib/api";
import styles from "./LugarDetalhe.module.css";

interface Props {
  place: PlaceCandidate;
  city: string;
  onClose: () => void;
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function LugarDetalhe({ place, city, onClose }: Props) {
  const [details, setDetails] = useState<PlaceDetails | null>(null);
  const info = CATEGORY_INFO[place.category] ?? CATEGORY_INFO.passeio;

  useEffect(() => {
    let alive = true;
    placeDetails(place.name, city, place.image ?? null).then(d => { if (alive) setDetails(d); });
    return () => { alive = false; };
  }, [place, city]);

  const photos = details?.photos ?? (place.image ? [place.image] : []);
  const about = [place.description, details?.summary].filter(Boolean);
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${place.name}, ${place.address ?? city}`)}`;

  return (
    <Sheet title={place.name} onClose={onClose}>
      {photos.length > 0 && (
        <div className={styles.photos} data-single={photos.length === 1 || undefined}>
          {photos.map(src => (
            <img key={src} src={src} alt={place.name} loading="lazy" referrerPolicy="no-referrer"
              onError={e => { e.currentTarget.hidden = true; }} />
          ))}
        </div>
      )}

      <div className={styles.tags}>
        <span>{info.emoji} {info.label}</span>
        {place.rating !== undefined && (
          <span>⭐ {place.rating.toLocaleString("pt-BR")}{place.reviews ? ` (${place.reviews.toLocaleString("pt-BR")})` : ""}</span>
        )}
        <span>{place.price ?? costLabel({ cost_level: place.cost, price_per_person: null })}</span>
      </div>

      {about.map(text => <p key={text} className={styles.about}>{text}</p>)}
      {!details && about.length === 0 && <p className={styles.muted}>Buscando informações...</p>}
      {details && about.length === 0 && <p className={styles.muted}>Ainda não há uma descrição deste lugar. Veja as avaliações no Google Maps.</p>}

      {place.address && <p className={styles.line}><Icon name="pin" size={18} /> {place.address}</p>}
      {place.phone && <a className={styles.line} href={`tel:${place.phone.replace(/[^\d+]/g, "")}`}>📞 {place.phone}</a>}

      {place.hours && (
        <dl className={styles.hours}>
          {Object.entries(place.hours).map(([day, h]) => <div key={day}><dt>{capitalize(day)}</dt><dd>{h}</dd></div>)}
        </dl>
      )}

      <div className={styles.actions}>
        <a href={mapUrl} target="_blank" rel="noopener noreferrer">Ver no Google Maps</a>
        {place.website && /^https?:/.test(place.website) && <a href={place.website} target="_blank" rel="noopener noreferrer">Abrir site</a>}
      </div>
      <p className={styles.muted}>Confira horários e preços antes de ir. Fontes: Google, Wikipédia e OpenStreetMap.</p>
    </Sheet>
  );
}
