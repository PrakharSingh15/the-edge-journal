import { useRef, useState } from "react";
import { Camera, Check, Trash2, Wallet } from "lucide-react";
import "./accounts.css";

export function Avatar({ user, preview }) {
  const image = preview || user.avatar;
  return (
    <span className="avatar">
      {image ? <img src={image} alt="" /> : user.display.slice(0, 1).toUpperCase()}
    </span>
  );
}

// Only send the cropped pixels. The original file and its metadata stay on the device.
async function thumbnail(file) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      !file.size || file.size > 5000000)
    throw Error("Choose a JPG, PNG or WebP image up to 5 MB.");
  const image = new Image();
  image.src = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(Error("Could not open this file."));
    reader.readAsDataURL(file);
  });
  await image.decode().catch(() => { throw Error("This image could not be read."); });
  const side = Math.min(image.naturalWidth, image.naturalHeight);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 192;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(image, (image.naturalWidth - side) / 2,
    (image.naturalHeight - side) / 2, side, side, 0, 0, 192, 192);
  const bytes = ctx.getImageData(0, 0, 192, 192).data;
  let raw = "";
  for (let i = 0; i < bytes.length; i += 8192)
    raw += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return { pixels: btoa(raw), preview: canvas.toDataURL() };
}

export function ProfilePhoto({ user, act }) {
  const file = useRef(null);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(fn) {
    setBusy(true);
    setError("");
    try { await fn(); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  function save(pixels) {
    run(async () => {
      await act("avatar", { pixels });
      setDraft(null);
    });
  }
  return (
    <div className="photo-editor">
      <Avatar user={user} preview={draft?.preview} />
      <div className="photo-options">
        <input hidden ref={file} type="file" aria-label="Profile photo"
          accept="image/jpeg,image/png,image/webp" onChange={(e) => {
            const selected = e.target.files[0];
            e.target.value = "";
            if (selected) run(async () => setDraft(await thumbnail(selected)));
          }} />
        <div className="row wrap">
          {draft ? <>
            <button className="primary" disabled={busy} onClick={() => save(draft.pixels)}>
              Save photo
            </button>
            <button disabled={busy} onClick={() => { setDraft(null); setError(""); }}>Cancel</button>
          </> : <>
            <button disabled={busy} onClick={() => file.current.click()}>
              <Camera />{user.avatar ? "Change photo" : "Add photo"}
            </button>
            {user.avatar && <button className="plain danger" disabled={busy}
              onClick={() => { if (confirm("Remove your profile photo?")) save(null); }}>
              Remove photo
            </button>}
          </>}
        </div>
        <small>{draft ? "Preview your photo before saving." : "JPG, PNG or WebP · Up to 5 MB"}</small>
        {error && <small role="alert">{error}</small>}
      </div>
    </div>
  );
}

export function AccountRows({ books, active, switchTo, remove }) {
  return books.map((b) => (
    <div className="account-choice" key={b.id}>
      <button className={"accountrow" + (b.id === active ? " selected" : "")}
        aria-pressed={b.id === active} onClick={() => switchTo(b.id)}>
        <Wallet />
        <span>{b.name}<small>{b.kind} · {b.currency}</small></span>
        {b.id === active && <Check className="push" />}
      </button>
      {books.length > 1 && (
        <button className="plain icon remove-journal" onClick={() => remove(b)}
          title={"Delete " + b.name} aria-label={"Delete journal " + b.name}>
          <Trash2 />
        </button>
      )}
    </div>
  ));
}

export function DeleteJournal({ target, active, close, act }) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  async function submit(e) {
    e.preventDefault();
    if (pending || name !== target.name) return;
    setPending(true);
    try {
      await act("delete-book", { book: target.id, version: target.version, name });
      close();
    } catch (e) {
      setError(e.message);
      setPending(false);
    }
  }
  return (
    <form className="stack confirm-journal" onSubmit={submit}>
      <div className="journal-summary">
        <Wallet />
        <span><b>{target.name}</b><small>{target.kind} · {target.currency}</small></span>
      </div>
      <p>This permanently deletes this journal and its trades, notes, playbooks and reports.
        {" "}{active.id === target.id ? "Another journal will open." : "You’ll stay in " + active.name + "."}
        {" "}Your profile and other journals will stay intact.</p>
      <label>Type <strong>{target.name}</strong> to confirm
        <input value={name} onChange={e => setName(e.target.value)} required
          aria-label="Confirm journal name" autoComplete="off" spellCheck={false} />
      </label>
      {error && <p role="alert">{error}</p>}
      <div className="row wrap">
        <button type="button" disabled={pending} onClick={close}>Cancel</button>
        <button className="confirm-remove" disabled={pending || name !== target.name}>
          <Trash2 />{pending ? "Deleting…" : "Delete journal"}
        </button>
      </div>
    </form>
  );
}

