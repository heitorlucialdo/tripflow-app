import { useState, useRef, useEffect } from "react";
import { useBackLayer } from "../../hooks/useBackLayer";
import { useAuth } from "../../hooks/useAuth";
import { useProfile } from "../../hooks/useProfile";
import { supabase } from "../../lib/supabase";
import { normalizePixKey } from "../../lib/pix";
import { maskCpf } from "../../lib/cpf";
import { formatDay } from "../../lib/trip-context";
import { PrivacidadeConta } from "./PrivacidadeConta";
import { PessoasBloqueadas } from "./PessoasBloqueadas";
import styles from "./Perfil.module.css";

interface Props {
  onClose: () => void;
}

type Section = "perfil" | "conta";

export function Perfil({ onClose }: Props) {
  useBackLayer(true, onClose);
  const { user, signOut } = useAuth();
  const { profile, saveProfile } = useProfile();
  const fileRef = useRef<HTMLInputElement>(null);

  const [section, setSection]           = useState<Section>("perfil");
  const [saving,  setSaving]            = useState(false);
  const [saved,   setSaved]             = useState(false);
  const [error,   setError]             = useState<string | null>(null);
  const [uploading, setUploading]       = useState(false);

  // Campos de perfil
  const [name,           setName]           = useState(user?.user_metadata?.full_name ?? "");
  const [nickname,       setNickname]       = useState(user?.user_metadata?.nickname ?? "");
  const [phone,          setPhone]          = useState("");
  const [emergencyEmail, setEmergencyEmail] = useState("");
  const [avatarUrl,      setAvatarUrl]      = useState<string>(
    (user?.user_metadata?.avatar_url as string) ?? ""
  );

  const [pixKey,         setPixKey]         = useState("");

  useEffect(() => {
    if (!profile) return;
    // Na primeira renderização o login ainda não carregou: sem isto o nome abria vazio e salvar o apagava
    setName(profile.name);
    setNickname(profile.nickname ?? "");
    setAvatarUrl(profile.avatar_url ?? "");
    setPixKey(profile.pix_key ?? "");
    setPhone(profile.phone ?? "");
    setEmergencyEmail(profile.emergency_email ?? "");
  }, [profile]);

  // Campos de conta
  const [newEmail,    setNewEmail]    = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPass, setConfirmPass] = useState("");

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);

  const email    = user?.email ?? "";
  const initials = name
    ? name.split(" ").map((w: string) => w[0]).slice(0, 2).join("").toUpperCase()
    : email[0]?.toUpperCase() ?? "?";

  // ─── Upload de foto ────────────────────────────────────────
  async function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    setUploading(true);
    setError(null);

    const ext  = file.name.split(".").pop();
    const path = `${user.id}/avatar.${ext}`;

    const { error: uploadErr } = await supabase.storage
      .from("avatars")
      .upload(path, file, { upsert: true });

    if (uploadErr) { setError("Erro ao enviar foto."); setUploading(false); return; }

    const { data } = supabase.storage.from("avatars").getPublicUrl(path);
    const url = data.publicUrl + `?t=${Date.now()}`;

    // Salva nos dois lugares para ficar disponível para outros usuários
    await supabase.auth.updateUser({ data: { avatar_url: url } });
    await saveProfile({ avatar_url: url });
    setAvatarUrl(url);
    setUploading(false);
  }

  // ─── Salvar perfil ─────────────────────────────────────────
  async function handleSavePerfil(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Preencha seu nome.");
      return;
    }
    if (pixKey.trim() && !normalizePixKey(pixKey)) {
      setError("Chave Pix inválida. Confira o formato.");
      return;
    }
    setSaving(true);

    // O metadata vai dentro do JWT: só nome e apelido, nunca dados pessoais.
    const { error: authErr } = await supabase.auth.updateUser({
      data: { full_name: name, nickname, phone: null, cpf: null, emergency_email: null },
    });

    // Salva campos extras na tabela profiles
    const dbErr = await saveProfile({
      name,
      nickname,
      phone,
      emergency_email: emergencyEmail,
      pix_key: pixKey.trim() || null,
    });

    setSaving(false);
    if (authErr || dbErr) { setError("Erro ao salvar. Tente novamente."); return; }
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  // ─── Salvar conta ──────────────────────────────────────────
  async function handleSaveConta(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (newPassword && newPassword !== confirmPass) {
      setError("As senhas não coincidem.");
      return;
    }

    setSaving(true);

    const updates: { email?: string; password?: string } = {};
    if (newEmail)    updates.email    = newEmail;
    if (newPassword) updates.password = newPassword;

    if (Object.keys(updates).length === 0) { setSaving(false); return; }

    const { error } = await supabase.auth.updateUser(updates);
    setSaving(false);
    if (error) { setError(error.message); return; }

    setSaved(true);
    setNewEmail(""); setNewPassword(""); setConfirmPass("");
    setTimeout(() => setSaved(false), 2000);
  }

  async function handleSignOut() {
    await signOut();
    onClose();
  }

  function formatPhone(v: string) {
    return v.replace(/\D/g, "")
      .replace(/(\d{2})(\d)/, "($1) $2")
      .replace(/(\d{5})(\d{4})$/, "$1-$2")
      .slice(0, 15);
  }

  return (
    <div className={styles.overlay} onClick={e => e.target === e.currentTarget && onClose()}>
      <div className={styles.sheet}>
        <div className={styles.handle} />

        {/* Avatar + nome */}
        <div className={styles.avatarArea}>
          <button
            className={styles.avatarBtn}
            onClick={() => fileRef.current?.click()}
            aria-label="Trocar foto de perfil"
          >
            {avatarUrl
              ? <img src={avatarUrl} className={styles.avatar} alt="foto" referrerPolicy="no-referrer" />
              : <div className={styles.avatarFallback}>{initials}</div>
            }
            <span className={styles.avatarOverlay}>
              {uploading ? "..." : "📷"}
            </span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className={styles.fileInput}
            onChange={handlePhotoChange}
          />
          <div className={styles.userInfo}>
            <span className={styles.userName}>{name || nickname || "Viajante"}</span>
            <span className={styles.userEmail}>{email}</span>
            {nickname && <span className={styles.userNickname}>@{nickname}</span>}
          </div>
        </div>

        {/* Tabs */}
        <div className={styles.tabs}>
          <button
            className={`${styles.tab} ${section === "perfil" ? styles.tabActive : ""}`}
            onClick={() => setSection("perfil")}
          >Perfil</button>
          <button
            className={`${styles.tab} ${section === "conta" ? styles.tabActive : ""}`}
            onClick={() => setSection("conta")}
          >Conta</button>
        </div>

        {error && <p className={styles.error}>{error}</p>}

        {/* ── Seção Perfil ── */}
        {section === "perfil" && (
          <form id="form-perfil" className={styles.form} onSubmit={handleSavePerfil}>
            <div className={styles.scrollArea}>
              <div className={styles.fieldGroup}>
                <label className={styles.label}>Nome completo</label>
                <div className={styles.inputWrap}>
                  <input className={styles.input} value={name}
                    onChange={e => setName(e.target.value)} placeholder="Seu nome" />
                </div>
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.label}>Apelido <span className={styles.labelHint}>(visível para o grupo)</span></label>
                <div className={styles.inputWrap}>
                  <input className={styles.input} value={nickname}
                    onChange={e => setNickname(e.target.value.toLowerCase().replace(/\s/g, ""))}
                    placeholder="ex: rafa, marquinhos" />
                </div>
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.label}>Celular <span className={styles.labelHint}>(emergência)</span></label>
                <div className={styles.inputWrap}>
                  <input className={styles.input} value={phone} inputMode="tel"
                    onChange={e => setPhone(formatPhone(e.target.value))}
                    placeholder="(00) 00000-0000" />
                </div>
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.label}>Email de emergência</label>
                <div className={styles.inputWrap}>
                  <input className={styles.input} value={emergencyEmail} type="email"
                    onChange={e => setEmergencyEmail(e.target.value)}
                    placeholder="contato@exemplo.com" />
                </div>
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.label}>{profile?.cpf ? "CPF e nascimento" : "Nascimento"}</label>
                <div className={styles.inputWrap}>
                  <input className={styles.input} disabled aria-label={profile?.cpf ? "CPF e data de nascimento" : "Data de nascimento"}
                    value={[
                      profile?.cpf && maskCpf(profile.cpf),
                      profile?.birth_date && formatDay(profile.birth_date, { day: "2-digit", month: "2-digit", year: "numeric" }),
                    ].filter(Boolean).join(" · ")} />
                </div>
                <p className={styles.fieldHint}>Só você vê. Para corrigir, fale com a gente.</p>
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.label}>Chave Pix</label>
                <div className={styles.inputWrap}>
                  <input className={styles.input} value={pixKey}
                    onChange={e => setPixKey(e.target.value)}
                    placeholder="CPF, e-mail, celular com DDD ou chave aleatória" />
                </div>
                <p className={styles.fieldHint}>
                  {pixKey.trim() && !normalizePixKey(pixKey)
                    ? "Chave não reconhecida. Celular: use o DDD, ex. (11) 98888-7777."
                    : "Visível só para o grupo das suas viagens, para te pagarem no acerto de contas"}
                </p>
              </div>

              <button type="button" className={styles.signOutBtn} onClick={handleSignOut}>
                Sair da conta
              </button>
            </div>

            <div className={styles.stickyFooter}>
              <button className={styles.exitBtn} type="button" onClick={onClose}>
                Sair sem salvar
              </button>
              <button className={styles.saveBtn} type="submit" disabled={saving || !profile}>
                {saving ? "Salvando..." : saved ? "Salvo!" : "Salvar perfil"}
              </button>
            </div>
          </form>
        )}

        {/* ── Seção Conta ── */}
        {section === "conta" && (
          <form id="form-conta" className={styles.form} onSubmit={handleSaveConta}>
            <div className={styles.scrollArea}>
              <div className={styles.fieldGroup}>
                <label className={styles.label}>Email atual</label>
                <div className={styles.inputWrap}>
                  <input className={styles.input} value={email} disabled />
                </div>
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.label}>Novo email</label>
                <div className={styles.inputWrap}>
                  <input className={styles.input} value={newEmail} type="email"
                    onChange={e => setNewEmail(e.target.value)}
                    placeholder="novo@email.com" />
                </div>
              </div>

              <div className={styles.divider} />

              <div className={styles.fieldGroup}>
                <label className={styles.label}>Nova senha</label>
                <div className={styles.inputWrap}>
                  <input className={styles.input} value={newPassword} type="password"
                    onChange={e => setNewPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres" />
                </div>
              </div>

              <div className={styles.fieldGroup}>
                <label className={styles.label}>Confirmar nova senha</label>
                <div className={styles.inputWrap}>
                  <input className={styles.input} value={confirmPass} type="password"
                    onChange={e => setConfirmPass(e.target.value)}
                    placeholder="Repita a senha" />
                </div>
              </div>

              <div className={styles.divider} />
              <PessoasBloqueadas />

              <div className={styles.divider} />
              {user && <PrivacidadeConta userId={user.id} onDeleted={onClose} />}

              <button type="button" className={styles.signOutBtn} onClick={handleSignOut}>
                Sair da conta
              </button>
            </div>

            <div className={styles.stickyFooter}>
              <button className={styles.exitBtn} type="button" onClick={onClose}>
                Sair sem salvar
              </button>
              <button className={styles.saveBtn} type="submit" disabled={saving}>
                {saving ? "Salvando..." : saved ? "Salvo!" : "Salvar alterações"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
