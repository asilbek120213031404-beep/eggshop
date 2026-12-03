import type { Profile } from '../auth/authContext'
import { PageHeader } from '../components/PageHeader'
import { SignOutButton } from '../components/SignOutButton'
import { ThemePicker } from '../components/ThemePicker'

interface SettingsPageProps {
  profile: Profile
  back?: { to: string; label: string }
}

export function SettingsPage({ profile, back }: SettingsPageProps) {
  const role = profile.role === 'owner' ? 'Ega' : `Kuryer${profile.login_id ? ` · ID: ${profile.login_id}` : ''}`

  return (
    <div className="space-y-5">
      <PageHeader title="Sozlamalar" back={back} />
      <section className="card flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold wrap-break-word">{profile.full_name}</h2>
          <p className="mt-0.5 text-[13px] text-muted">
            {role} · {profile.phone}
          </p>
        </div>
        <SignOutButton />
      </section>
      <section className="card space-y-3">
        <div>
          <h2 className="text-[15px] font-semibold">Ko'rinish</h2>
          <p className="mt-0.5 text-[13px] text-muted">
            "Tizim" tanlansa, telefon yoki kompyuterning sozlamasiga ergashadi. Tanlov shu qurilmada saqlanadi.
          </p>
        </div>
        <ThemePicker />
      </section>
    </div>
  )
}
