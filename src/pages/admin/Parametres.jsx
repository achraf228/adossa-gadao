import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import PageHeader from '../../components/admin/PageHeader'
import Button from '../../components/common/Button'
import FormInput from '../../components/common/FormInput'
import { AsyncView } from '../../components/common/StateBlock'
import { getSettings, saveSettings } from '../../services/adminService'
import { useResource } from '../../hooks/useResource'
import { applyApiValidationErrors } from '../../utils/formErrors'
import { EMAIL_RE, PHONE_RE } from '../../utils/validators'
import { cn } from '../../utils/format'

function Toggle({ label, hint, checked, onChange }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-sand py-3">
      <div><p className="text-sm font-bold">{label}</p>{hint && <p className="text-xs text-bark/60">{hint}</p>}</div>
      <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)} className={cn('relative h-7 w-12 shrink-0 transition-colors', checked ? 'bg-gold' : 'bg-bark/25')}>
        <span className={cn('absolute top-1 left-1 h-5 w-5 bg-white shadow transition-transform', checked && 'translate-x-5')} />
      </button>
    </div>
  )
}

const GROUPS = [
  {
    title: 'Site',
    fields: [
      { key: 'site_name', label: 'Nom du site', max: 255 },
      { key: 'site_slogan', label: 'Slogan', max: 255 },
      { key: 'site_about', label: 'Présentation', area: true, max: 10000 },
    ],
  },
  {
    title: 'Comité',
    fields: [
      { key: 'committee_name', label: 'Nom du comité', max: 255 },
      { key: 'committee_email', label: 'E-mail de contact', type: 'email', max: 190 },
      { key: 'committee_phone', label: 'Téléphone', type: 'tel', phone: true, max: 255 },
    ],
  },
  {
    title: 'Lieu de l’événement',
    fields: [
      { key: 'event_venue', label: 'Lieu', max: 255 },
      { key: 'event_address', label: 'Adresse', area: true, max: 10000 },
      { key: 'event_access', label: 'Accès', area: true, max: 10000 },
      { key: 'event_lodging', label: 'Hébergement', area: true, max: 10000 },
    ],
  },
  {
    title: 'Réseaux sociaux',
    fields: [
      { key: 'social_facebook', label: 'Facebook', type: 'url', url: true, max: 255 },
      { key: 'social_instagram', label: 'Instagram', type: 'url', url: true, max: 255 },
      { key: 'social_youtube', label: 'YouTube', type: 'url', url: true, max: 255 },
      { key: 'social_tiktok', label: 'TikTok', type: 'url', url: true, max: 255 },
    ],
  },
  {
    title: 'Tem Aliya Kozoh',
    fields: [
      { key: 'tem_aliya_kozoh_registration_deadline', label: 'Date limite des candidatures', type: 'date' },
      { key: 'tem_aliya_kozoh_show_date', label: 'Date de la présentation', type: 'date' },
      { key: 'tem_aliya_kozoh_rules', label: 'Règlement', area: true, max: 10000 },
    ],
  },
]

function settingRules(field) {
  const rules = { maxLength: { value: field.max || 255, message: `${field.max || 255} caractères maximum.` } }
  if (field.type === 'email') rules.validate = (value) => !value || EMAIL_RE.test(value) || 'Format d’e-mail invalide.'
  if (field.phone) rules.validate = (value) => !value || PHONE_RE.test(value) || 'Format de téléphone invalide.'
  if (field.url) rules.validate = (value) => {
    if (!value) return true
    try { return ['http:', 'https:'].includes(new URL(value).protocol) || 'Indiquez une URL http(s) valide.' }
    catch { return 'Indiquez une URL http(s) valide.' }
  }
  if (field.type === 'date') rules.validate = (value) => !value || !Number.isNaN(Date.parse(value)) || 'Date invalide.'
  return rules
}

export default function Parametres() {
  const { data, status, error, reload } = useResource(getSettings)
  const { register, control, handleSubmit, reset, setError, formState: { errors, isDirty, isSubmitting } } = useForm({ defaultValues: { settings: {} } })
  useEffect(() => { if (data) reset({ settings: data }) }, [data, reset])

  const submit = async ({ settings }) => {
    const payload = {
      ...settings,
      current_edition_id: settings.current_edition_id ? Number(settings.current_edition_id) : null,
    }
    try {
      const saved = await saveSettings(payload)
      reset({ settings: saved })
      toast.success('Paramètres enregistrés')
    } catch (requestError) {
      const overrides = Object.fromEntries(Object.keys(settings).map((key) => [`settings.${key}`, `settings.${key}`]))
      applyApiValidationErrors(requestError, setError, overrides)
      toast.error(requestError.message)
    }
  }

  return (
    <>
      <PageHeader title="Paramètres" />
      <AsyncView status={status} error={error} reload={reload}>
        <form onSubmit={handleSubmit(submit)} noValidate className="grid max-w-3xl gap-6">
          {GROUPS.map((group) => (
            <section key={group.title} className="grid gap-4 border-t-4 border-gold bg-white p-6 sm:grid-cols-2" aria-label={group.title}>
              <h2 className="text-2xl sm:col-span-2">{group.title}</h2>
              {group.fields.map((field) => {
                const name = `settings.${field.key}`
                const errorMessage = errors.settings?.[field.key]?.message
                return <FormInput key={field.key} as={field.area ? 'textarea' : 'input'} label={field.label} type={field.type || 'text'} error={errorMessage} className={field.area ? 'sm:col-span-2' : undefined} {...register(name, settingRules(field))} />
              })}
            </section>
          ))}
          <section className="border-t-4 border-gold bg-white p-6" aria-label="Candidatures et newsletter">
            <h2 className="mb-2 text-2xl">Candidatures et newsletter</h2>
            <Controller control={control} name="settings.tem_aliya_kozoh_registrations_open" render={({ field }) => <Toggle label="Candidatures Tem Aliya Kozoh ouvertes" hint="Autoriser l’envoi de nouvelles candidatures." checked={!!field.value} onChange={field.onChange} />} />
            <Controller control={control} name="settings.newsletter_enabled" render={({ field }) => <Toggle label="Lettre d’information" hint="Afficher le formulaire d’inscription sur le site." checked={!!field.value} onChange={field.onChange} />} />
            <FormInput label="ID de l’édition courante" type="number" error={errors.settings?.current_edition_id?.message} {...register('settings.current_edition_id', { validate: (value) => !value || (Number.isInteger(Number(value)) && Number(value) >= 1) || 'Indiquez un identifiant positif.' })} />
          </section>
          <div className="flex gap-3"><Button type="submit" loading={isSubmitting} disabled={!isDirty}>Enregistrer</Button><Button variant="outlineDark" disabled={!isDirty} onClick={() => reset({ settings: data })}>Annuler les modifications</Button></div>
        </form>
      </AsyncView>
    </>
  )
}
