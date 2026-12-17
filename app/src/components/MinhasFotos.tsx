import { useEffect, useMemo, useRef, useState } from "react";
import { useBackLayer } from "../hooks/useBackLayer";
import { useBlocks } from "../hooks/useBlocks";
import { Denunciar } from "./Denunciar/Denunciar";
import { Icon } from "./Icon";
import { useLocalPhotos } from "../hooks/useLocalPhotos";
import { useTripPhotos, type TripPhoto } from "../hooks/useTripPhotos";
import { useTrip } from "../hooks/useTrip";
import { memberLabel, type Trip } from "../lib/trip-context";

const message = (err: unknown) => err instanceof Error && err.message !== "imagem"
  ? err.message
  : "Não consegui abrir essa imagem. Tente outra foto.";

export function MinhasFotos({ trip }: { trip: Trip }) {
  const { members, isAdmin } = useTrip();
  const { photos: allPhotos, urls, loading, error: loadError, me, addPhoto, deletePhoto } = useTripPhotos(trip.id);
  const blocked = useBlocks();
  // Bloquear esconde as fotos da pessoa só para quem bloqueou
  const photos = useMemo(() => allPhotos.filter(p => !blocked.has(p.uploader_id)), [allPhotos, blocked]);
  const local = useLocalPhotos();
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, setPending]   = useState<File[]>([]);
  const [caption, setCaption]   = useState("");
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError]       = useState<string | null>(null);
  const [openId, setOpenId]     = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [reporting, setReporting] = useState<TripPhoto | null>(null);

  const preview = useMemo(() => pending[0] ? URL.createObjectURL(pending[0]) : null, [pending]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const index = photos.findIndex(p => p.id === openId);
  const open: TripPhoto | undefined = photos[index];

  function author(p: TripPhoto): string {
    if (p.uploader_id === me) return "Você";
    const m = members.find(x => x.user_id === p.uploader_id);
    return m ? memberLabel(m) : "Ex-membro";
  }

  function show(id: string | null) {
    setOpenId(id);
    setConfirming(false);
    setError(null);
  }

  function step(dir: -1 | 1) {
    show(photos[(index + dir + photos.length) % photos.length].id);
  }

  useBackLayer(Boolean(open), () => show(null));
  useBackLayer(pending.length > 0, () => { if (!progress) setPending([]); });

  function onFiles(e: React.ChangeEvent<HTMLInputElement>) {
    setPending(Array.from(e.target.files ?? []));
    setCaption("");
    setError(null);
    // Permite escolher o mesmo arquivo de novo
    e.target.value = "";
  }

  async function send() {
    const files = pending;
    setError(null);
    for (const [i, file] of files.entries()) {
      setProgress(files.length > 1 ? `Enviando ${i + 1} de ${files.length}...` : "Enviando...");
      try {
        await addPhoto(file, caption);
      } catch (err) {
        // As que já subiram saem da fila, para tentar de novo só as que faltam
        setPending(files.slice(i));
        setError(message(err));
        setProgress(null);
        return;
      }
    }
    setPending([]);
    setProgress(null);
  }

  async function sendLocal() {
    setError(null);
    const list = local.photos;
    for (const [i, p] of list.entries()) {
      setProgress(`Enviando ${i + 1} de ${list.length}...`);
      try {
        const blob = await (await fetch(p.dataUrl)).blob();
        await addPhoto(new File([blob], "foto", { type: blob.type }), p.caption === "Sem legenda" ? "" : p.caption);
        await local.removeLocal(p.id);
      } catch (err) {
        setError(message(err));
        break;
      }
    }
    setProgress(null);
  }

  async function remove(photo: TripPhoto) {
    if (!confirming) { setConfirming(true); return; }
    const next = photos.length > 1 ? photos[(index + 1) % photos.length].id : null;
    setDeleting(true);
    try {
      await deletePhoto(photo);
      show(next);
    } catch (err) {
      setError(message(err));
      setConfirming(false);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section className="minhasfotos-section">
      <h2 className="section-title">Nossas fotos</h2>
      <p className="galeria-sub">Todo mundo da viagem vê e pode enviar. Só o grupo tem acesso.</p>

      <div className="minhasfotos-actions">
        <button className="camera-btn" onClick={() => inputRef.current?.click()} disabled={progress !== null}>
          {progress ?? "Adicionar fotos"}
        </button>
        <input ref={inputRef} type="file" accept="image/*" multiple hidden onChange={onFiles} />
      </div>

      {local.photos.length > 0 && (
        <div className="minhasfotos-actions">
          <button className="photo-btn-cancel" onClick={sendLocal} disabled={progress !== null}>
            Enviar para o grupo {local.photos.length === 1 ? "1 foto salva" : `${local.photos.length} fotos salvas`} só neste aparelho
          </button>
        </div>
      )}

      {(error || loadError) && !open && pending.length === 0 && <p className="galeria-sub" role="alert">{error ?? loadError}</p>}

      {pending.length > 0 && (
        <div className="photo-confirm-overlay" onClick={e => { if (e.target === e.currentTarget && !progress) setPending([]); }}>
          <div className="photo-confirm-box">
            {preview && <img src={preview} alt="Prévia" className="photo-confirm-img" />}
            {pending.length > 1 && <p className="galeria-sub">{pending.length} fotos escolhidas</p>}
            <input
              className="photo-caption-input"
              placeholder="Legenda (opcional)"
              value={caption}
              maxLength={120}
              onChange={e => setCaption(e.target.value)}
            />
            {error && <p className="galeria-sub" role="alert">{error}</p>}
            <div className="photo-confirm-btns">
              <button className="photo-btn-cancel" onClick={() => setPending([])} disabled={progress !== null}>Cancelar</button>
              <button className="photo-btn-save" onClick={send} disabled={progress !== null}>{progress ?? "Enviar"}</button>
            </div>
          </div>
        </div>
      )}

      {photos.length === 0 ? (
        <p className="minhasfotos-empty">{loading ? "Carregando fotos..." : "Nenhuma foto ainda. Envie a primeira da viagem!"}</p>
      ) : (
        <div className="galeria-grid">
          {photos.map(p => (
            <div key={p.id} className="galeria-item" role="button" tabIndex={0}
              onClick={() => show(p.id)} onKeyDown={e => e.key === "Enter" && show(p.id)}>
              {urls[p.storage_path] && <img src={urls[p.storage_path]} alt={p.caption ?? `Foto de ${author(p)}`} loading="lazy" />}
              <div className="galeria-caption">{p.caption ?? author(p)}</div>
            </div>
          ))}
        </div>
      )}

      {open && (
        <div className="lightbox-overlay" onClick={e => { if (e.target === e.currentTarget) show(null); }}>
          <button className="lightbox-close" onClick={() => show(null)} aria-label="Fechar"><Icon name="close" size={20} /></button>
          {photos.length > 1 && <button className="lightbox-nav lightbox-prev" onClick={() => step(-1)} aria-label="Foto anterior"><Icon name="chevron" size={22} /></button>}

          <div className="lightbox-content">
            <img src={urls[open.storage_path]} alt={open.caption ?? `Foto de ${author(open)}`} />
            {open.caption && <p className="lightbox-caption">{open.caption}</p>}
            <span className="lightbox-counter">
              {index + 1} / {photos.length} · {author(open)} · {new Date(open.taken_at).toLocaleDateString("pt-BR")}
            </span>
            {error && <p className="lightbox-counter" role="alert">{error}</p>}
            {(isAdmin || open.uploader_id === me) && (
              <button className="photo-delete-btn" onClick={() => remove(open)} disabled={deleting}>
                <Icon name="trash" size={20} />
                {deleting ? "Excluindo..." : confirming ? "Excluir para todo o grupo?" : "Excluir foto"}
              </button>
            )}
            {open.uploader_id !== me && (
              <button className="photo-report-btn" onClick={() => { setReporting(open); show(null); }}>
                <Icon name="flag" size={18} />
                Denunciar foto
              </button>
            )}
          </div>

          {photos.length > 1 && <button className="lightbox-nav lightbox-next" onClick={() => step(1)} aria-label="Próxima foto"><Icon name="chevron" size={22} /></button>}
        </div>
      )}

      {reporting && (
        <Denunciar
          target={{ kind: "photo", tripId: trip.id, photoId: reporting.id }}
          onClose={() => setReporting(null)}
        />
      )}
    </section>
  );
}
