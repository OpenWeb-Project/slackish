import { useEffect, useState, type FormEvent } from "react";
import { fetchRegistration, finishProfile, signIn, signOut, signUp } from "./net";
import type { ChapterId, User } from "./types";
import { Icon } from "./ui";
import { CHAPTERS, CRAFTS } from "./util";
import { BrandLogo, BrandMark, BrandPanel } from "./Brand";

function SignIn({ onSwitch }: { onSwitch: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await signIn(email, password);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <form className="onboard-step auth-form" onSubmit={submit}>
      <h2>Sign in</h2>
      <p>Welcome back. Pick up the conversation where you left off.</p>
      <label className="field">
        <span>Email</span>
        <input
          className="input"
          type="email"
          autoComplete="username"
          autoFocus
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      <label className="field">
        <span>Password</span>
        <input
          className="input"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
      <div className="onboard-foot">
        <button type="button" className="btn btn-quiet" onClick={onSwitch}>
          New here? Create an account
        </button>
        <button className="btn btn-primary" disabled={busy || !email || !password}>
          {busy ? "Signing in" : "Sign in"}
        </button>
      </div>
    </form>
  );
}

function SignUp({ onSwitch, existing = false }: { onSwitch: () => void; existing?: boolean }) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [inviteRequired, setInviteRequired] = useState(false);
  const [title, setTitle] = useState("");
  const [org, setOrg] = useState("");
  const [chapter, setChapter] = useState<ChapterId>("akl");
  const [crafts, setCrafts] = useState<string[]>([]);
  const [mentoring, setMentoring] = useState<User["mentoring"] | undefined>();
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    fetchRegistration()
      .then((settings) => live && setInviteRequired(Boolean(settings?.inviteRequired)))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  const steps = ["About you", "Your place and craft", "Community guidelines"];
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const firstOk =
    name.trim() && (existing || (emailOk && password.length >= 8)) && (!inviteRequired || inviteCode.trim());

  const finish = async () => {
    setBusy(true);
    setError("");
    try {
      const fn = existing ? finishProfile : signUp;
      await fn({
        name: name.trim(),
        email: email.trim(),
        password,
        inviteCode: inviteCode.trim(),
        title: title.trim(),
        org: org.trim(),
        chapter,
        crafts,
        mentoring,
      });
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
      if (/invite code/i.test((err as Error).message)) setInviteRequired(true);
      if (/email|password|name|invite code/i.test((err as Error).message)) setStep(0);
    }
  };

  return (
    <>
      <ol className="steps">
        {steps.map((label, i) => (
          <li key={label} className={i === step ? "is-on" : i < step ? "is-done" : ""}>
            <span>{i < step ? <Icon name="check" size={12} /> : i + 1}</span>
            {label}
          </li>
        ))}
      </ol>

      {step === 0 && (
        <form
          className="onboard-step"
          onSubmit={(e) => {
            e.preventDefault();
            if (firstOk) setStep(1);
          }}
        >
          <h2>{existing ? "Finish setting up" : "Create your account"}</h2>
          <p>
            {existing ? "You are signed in, but your member profile is not set up yet. " : ""}This is how you will
            appear to other members. You can change it later in Preferences.
          </p>
          <label className="field">
            <span>Your name</span>
            <input
              className="input"
              autoFocus
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="First and last name"
            />
          </label>
          <div className="two-col">
            {!existing && (
              <label className="field">
                <span>Email</span>
                <input
                  className="input"
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
            )}
            {!existing && (
              <label className="field">
                <span>Password</span>
                <input
                  className="input"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <small>At least 8 characters</small>
              </label>
            )}
            <label className="field">
              <span>What you do</span>
              <input
                className="input"
                autoComplete="organization-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Product Manager, Designer"
              />
            </label>
            <label className="field">
              <span>Where you work, if you want to say</span>
              <input
                className="input"
                autoComplete="organization"
                value={org}
                onChange={(e) => setOrg(e.target.value)}
                placeholder="Company or independent"
              />
            </label>
          </div>
          {inviteRequired && (
            <label className="field">
              <span>Community invite code</span>
              <input
                className="input"
                autoComplete="off"
                type="password"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                required
              />
            </label>
          )}
          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}
          <div className="onboard-foot">
            <button type="button" className="btn btn-quiet" onClick={onSwitch}>
              {existing ? "Sign out" : "Have an account? Sign in"}
            </button>
            <button className="btn btn-primary" disabled={!firstOk}>
              Continue
            </button>
          </div>
        </form>
      )}

      {step === 1 && (
        <div className="onboard-step">
          <h2>Where are you based?</h2>
          <p>We will add you to your chapter channel so you hear about local events.</p>
          <div className="chapter-grid">
            {(Object.keys(CHAPTERS) as (ChapterId | "online")[])
              .filter((k): k is ChapterId => k !== "online")
              .map((k) => (
                <button
                  key={k}
                  className={"chapter" + (chapter === k ? " is-on" : "")}
                  onClick={() => setChapter(k)}
                  aria-pressed={chapter === k}
                >
                  <strong>{CHAPTERS[k].en}</strong>
                </button>
              ))}
          </div>
          <h3>What is your craft? Choose up to four.</h3>
          <div className="pick-chips">
            {CRAFTS.map((c) => {
              const on = crafts.includes(c);
              return (
                <button
                  key={c}
                  className={"chip-btn" + (on ? " is-on" : "")}
                  aria-pressed={on}
                  onClick={() =>
                    setCrafts(on ? crafts.filter((x) => x !== c) : crafts.length < 4 ? [...crafts, c] : crafts)
                  }
                >
                  {c}
                </button>
              );
            })}
          </div>
          <h3>Mentoring</h3>
          <div className="pick-chips">
            {(
              [
                [undefined, "Not right now"],
                ["offering", "I can mentor someone"],
                ["seeking", "I would like a mentor"],
              ] as [User["mentoring"] | undefined, string][]
            ).map(([v, label]) => (
              <button
                key={label}
                className={"chip-btn" + (mentoring === v ? " is-on" : "")}
                aria-pressed={mentoring === v}
                onClick={() => setMentoring(v)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="onboard-foot">
            <button className="btn" onClick={() => setStep(0)}>
              Back
            </button>
            <button className="btn btn-primary" onClick={() => setStep(2)}>
              Continue
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="onboard-step">
          <h2>How we look after each other</h2>
          <p>These are the guidelines for taking part in the community.</p>
          <ul className="kawa">
            <li>
              <strong>Be generous.</strong> Share what you know, including what went badly.
            </li>
            <li>
              <strong>Be kind, be direct.</strong> Disagree with the idea, not the person.
            </li>
            <li>
              <strong>No selling in the channels.</strong> Roles go in #jobs, with a salary band.
            </li>
            <li>
              <strong>What is said here stays here.</strong> No screenshots into your work chat.
            </li>
            <li>
              <strong>Respect people’s languages.</strong> Take care when spelling names and unfamiliar words.
            </li>
          </ul>
          <label className="agree">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />I will keep to the
            community guidelines
          </label>
          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}
          <div className="onboard-foot">
            <button className="btn" onClick={() => setStep(1)}>
              Back
            </button>
            <button className="btn btn-primary" disabled={!agree || busy} onClick={finish}>
              {busy ? "Creating your account" : "Join the workspace"}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function AuthScreen({ needsProfile = false, invited = false }: { needsProfile?: boolean; invited?: boolean }) {
  const [mode, setMode] = useState<"in" | "up">("in");
  return (
    <div className="auth-page">
      <div className="auth-card">
        <BrandPanel invited={invited} />
        <div className="onboard-form">
          {needsProfile ? (
            <SignUp existing onSwitch={signOut} />
          ) : mode === "in" ? (
            <SignIn onSwitch={() => setMode("up")} />
          ) : (
            <SignUp onSwitch={() => setMode("in")} />
          )}
        </div>
      </div>
    </div>
  );
}

export function Splash({ text }: { text: string }) {
  return (
    <div className="auth-page">
      <div className="splash">
        <BrandMark tile />
        <BrandLogo />
        <p role="status">{text}</p>
      </div>
    </div>
  );
}
