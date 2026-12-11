import { useState } from "react";
import { Icon } from "../Icon";
import { generateItinerary, placesAround, type PlaceCandidate, type TripDocument } from "../../lib/api";
import { AnexoRoteiro } from "../AnexoRoteiro/AnexoRoteiro";
import { fetchAttractions } from "../../lib/places";
import { useVoiceInput } from "../../hooks/useVoiceInput";
import { VoicePanel } from "../Voz/VoicePanel";
import { tripDays, type Trip, type TripTier } from "../../lib/trip-context";
import styles from "./EstiloRoteiro.module.css";

const TIERS: { id: TripTier; title: string; desc: string; price: string }[] = [
  { id: "economico",     title: "Econômico",     desc: "Praias, mirantes e comida boa e barata",    price: "$" },
  { id: "medio",         title: "Médio",         desc: "Mistura de grátis e pago, um bar à noite",  price: "$$" },
  { id: "premium",       title: "Premium",       desc: "Experiências, restaurantes e baladas top",  price: "$$$" },
  { id: "personalizado", title: "Personalizado", desc: "Fale o que quer ou envie seu roteiro (PDF ou Word)",          price: "IA" },
];

// Os lugares reais da região vão como sugestão para a IA não inventar endereço
const candidateCache = new Map<string, PlaceCandidate[]>();

// Com menos que isso a IA não consegue variar os dias
const ENOUGH_PLACES = 10;

interface CandidateOptions {
  // A busca no Google gasta a cota mensal do app: só quem vai gerar o roteiro inteiro usa
  google?: boolean;
  night?: boolean;
  cafes?: boolean;
}

async function loadCandidates(trip: Trip, onProgress: (p: number) => void, { google = false, night = false, cafes = false }: CandidateOptions = {}): Promise<PlaceCandidate[]> {
  if (trip.destination_lat === null || trip.destination_lng === null) return [];
  const area = `${trip.destination_lat},${trip.destination_lng}`;
  const googleKey = `${area}|${night}|${cafes}`;
  const cached = candidateCache.get(google ? googleKey : area);
  if (cached) return cached;
  const center = { lat: trip.destination_lat, lng: trip.destination_lng };

  if (google) {
    try {
      const list = await placesAround({ ...center, city: trip.destination }, { days: tripDays(trip).length, night, cafes });
      if (list.length >= ENOUGH_PLACES) {
        candidateCache.set(googleKey, list);
        // O ajuste por conversa aproveita a mesma lista
        candidateCache.set(area, list);
        return list;
      }
    } catch { /* cota esgotada ou fora do ar: segue para os mapas abertos */ }
  }

  try {
    const found = await fetchAttractions(center, center, (done, total) => onProgress(done / total));
    const list = [...found]
      .sort((a, b) => b.score - a.score)
      .slice(0, 100)
      .map(a => ({ name: a.name, category: a.category, cost: a.cost, lat: a.lat, lng: a.lng, address: a.address, image: a.image || undefined }));
    // Lista curta é sinal de mapa lento: na próxima vez vale procurar de novo
    if (list.length >= ENOUGH_PLACES) candidateCache.set(area, list);
    return list;
  } catch {
    return [];
  }
}

export { loadCandidates };

interface Props {
  trip: Trip;
  onDone: () => void;
  replacing?: boolean;
}

export function EstiloRoteiro({ trip, onDone, replacing = false }: Props) {
  const [tier, setTier]         = useState<TripTier>(trip.tier ?? "medio");
  const [notes, setNotes]       = useState("");
  const [doc, setDoc]           = useState<TripDocument | null>(null);
  const [phase, setPhase]       = useState<"idle" | "places" | "ai">("idle");
  const [progress, setProgress] = useState(0);
  const [error, setError]       = useState<string | null>(null);
  const voice = useVoiceInput(said => setNotes(prev => `${prev} ${said}`.trim().slice(0, 500)));

  async function generate() {
    setError(null);
    setPhase("places"); setProgress(0);
    const candidates = await loadCandidates(trip, setProgress, {
      google: true, night: /\b(bar|bares|balada|baladas|noite)\b/i.test(notes), cafes: /\bcaf[ée]s?\b/i.test(notes),
    });
    setPhase("ai");
    try {
      await generateItinerary(trip.id, { tier, notes: notes.trim() || undefined, candidates, document: tier === "personalizado" && doc ? doc : undefined });
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não consegui montar o roteiro agora.");
    } finally {
      setPhase("idle");
    }
  }

  const busy = phase !== "idle";
  const needsNotes = tier === "personalizado" && !notes.trim() && !doc;

  return (
    <div className={styles.wrap}>
      <div className={styles.tiers} role="radiogroup" aria-label="Estilo do roteiro">
        {TIERS.map(t => (
          <button
            key={t.id}
            role="radio"
            aria-checked={tier === t.id}
            className={`${styles.tier} ${tier === t.id ? styles.tierOn : ""}`}
            onClick={() => setTier(t.id)}
            disabled={busy}
          >
            <span className={styles.price}>{t.price}</span>
            <strong>{t.title}</strong>
            <span>{t.desc}</span>
          </button>
        ))}
      </div>

      {tier === "personalizado" && <AnexoRoteiro value={doc} onChange={setDoc} disabled={busy} />}

      <label className={styles.notesLabel}>
        {tier === "personalizado" ? (doc ? "Quer acrescentar algo? (opcional)" : "Ou conte o que o grupo quer fazer") : "Algum pedido? (opcional)"}
        <div className={styles.notesRow}>
          <textarea
            className={styles.notes}
            value={notes}
            onChange={e => setNotes(e.target.value)}
            maxLength={500}
            rows={3}
            disabled={busy}
            placeholder="Ex.: ver o pôr do sol na praia, um dia de trilha, frutos do mar, balada no sábado"
          />
          {voice.supported && !voice.listening && (
            <button type="button" className={styles.mic} onClick={voice.start} disabled={busy} aria-label="Falar o pedido">
              <Icon name="mic" size={20} />
            </button>
          )}
        </div>
      </label>

      {voice.listening && <VoicePanel voice={voice} showTranscript confirmLabel="Usar texto" />}
      {voice.error && <p className={styles.error}>{voice.error}</p>}

      {busy && (
        <div className={styles.progress} aria-live="polite">
          <div style={{ width: `${phase === "places" ? 10 + progress * 50 : 75}%` }} />
          <span>{phase === "places" ? "Procurando lugares reais na região..." : (doc && tier === "personalizado" ? "A IA está lendo o seu roteiro..." : "A IA está montando os dias...")}</span>
        </div>
      )}
      {error && <p className={styles.error}>{error}</p>}
      {replacing && !busy && <p className={styles.warn}>O roteiro atual e os votos dele serão substituídos.</p>}

      <button className={styles.cta} onClick={generate} disabled={busy || needsNotes}>
        <Icon name="sparkle" size={18} /> {busy ? "Montando..." : replacing ? "Gerar novo roteiro" : "Montar roteiro com IA"}
      </button>
    </div>
  );
}
