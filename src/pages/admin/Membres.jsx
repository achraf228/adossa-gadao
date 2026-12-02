import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { Plus, Search, Trash2, Users } from 'lucide-react'
import PageHeader from '../../components/admin/PageHeader'
import Badge from '../../components/common/Badge'
import Button from '../../components/common/Button'
import ConfirmDialog from '../../components/common/ConfirmDialog'
import FormInput from '../../components/common/FormInput'
import Modal from '../../components/common/Modal'
import DataTable from '../../components/common/DataTable'
import PaginationControls from '../../components/common/PaginationControls'
import { AsyncView, EmptyState } from '../../components/common/StateBlock'
import { createMember, deleteMember, getMember, getMembers, updateMember } from '../../services/adminService'
import { useResource } from '../../hooks/useResource'
import { applyApiValidationErrors } from '../../utils/formErrors'
import { EMAIL_RE, PHONE_RE } from '../../utils/validators'
import { formatDate } from '../../utils/format'

const ROLE_LABELS = { admin: 'Administrateur', editor: 'Éditeur', member: 'Membre' }
const STATUS_LABELS = { active: 'Actif', inactive: 'Inactif', suspended: 'Suspendu' }
const EMPTY_MEMBER = { name: '', email: '', phone: '', password: '', role: 'member', status: 'active' }

export default function Membres() {
  const [page, setPage] = useState(1)
  const [query, setQuery] = useState('')
  const { data, setData, status, error, reload } = useResource(() => getMembers(page, query))
  const [q, setQ] = useState('')
  const [detail, setDetail] = useState(null)
  const [editing, setEditing] = useState(null)
  const [toDelete, setToDelete] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm({ defaultValues: EMPTY_MEMBER })
  const initialLoad = useRef(true)
  const isEditing = Boolean(editing && editing !== 'new')
  const rows = data || []

  useEffect(() => {
    if (editing === 'new') reset(EMPTY_MEMBER)
    else if (editing) reset({ ...EMPTY_MEMBER, ...editing, password: '' })
  }, [editing, reset])

  useEffect(() => {
    const timer = setTimeout(() => { setQuery(q.trim()); setPage(1) }, 300)
    return () => clearTimeout(timer)
  }, [q])

  useEffect(() => {
    if (initialLoad.current) {
      initialLoad.current = false
      return
    }
    reload()
  }, [page, query, reload])

  const refresh = async () => setData(await getMembers(page, query))
  const openMember = async (member, mode) => {
    setDetailLoading(true)
    try {
      const full = await getMember(member.id)
      if (mode === 'edit') setEditing(full)
      else setDetail(full)
    } catch (requestError) {
      toast.error(requestError.message)
    } finally {
      setDetailLoading(false)
    }
  }

  const submit = async (values) => {
    const payload = {
      name: values.name.trim(),
      phone: values.phone.trim() || null,
      role: values.role,
      status: values.status,
    }
    if (!isEditing) Object.assign(payload, { email: values.email.trim(), password: values.password })
    try {
      if (isEditing) await updateMember(editing.id, payload)
      else await createMember(payload)
      await refresh()
      toast.success(isEditing ? 'Membre modifié' : 'Membre créé')
      setEditing(null)
    } catch (requestError) {
      applyApiValidationErrors(requestError, setError)
      toast.error(requestError.message)
    }
  }

  const remove = async () => {
    try {
      await deleteMember(toDelete.id)
      await refresh()
      toast.success('Membre supprimé')
    } catch (requestError) {
      toast.error(requestError.message)
    } finally {
      setToDelete(null)
    }
  }

  return (
    <>
      <PageHeader title="Membres">
        <Button icon={Plus} onClick={() => setEditing('new')}>Ajouter un membre</Button>
      </PageHeader>
      <div className="relative mb-5 max-w-sm"><Search size={16} className="absolute top-1/2 left-3 -translate-y-1/2 text-bark/50" /><input value={q} onChange={(event) => setQ(event.target.value)} aria-label="Rechercher un membre" placeholder="Rechercher par nom ou e-mail" className="input-base pl-9" /></div>
      <AsyncView status={status} error={error} reload={reload} empty={<EmptyState icon={Users} title="Aucun membre" text="Les membres inscrits apparaîtront ici." action={<Button icon={Plus} onClick={() => setEditing('new')}>Ajouter un membre</Button>} />}>
        <DataTable caption="Liste des membres" rows={rows} empty={<EmptyState icon={Search} title="Aucun résultat" text={`Aucun membre ne correspond à « ${q} ».`} />}
          columns={[
            { key: 'name', header: 'Nom', render: (member) => <b>{member.name}</b> },
            { key: 'email', header: 'E-mail' },
            { key: 'phone', header: 'Téléphone', render: (member) => member.phone || '—' },
            { key: 'role', header: 'Rôle', render: (member) => <Badge tone={member.role === 'member' ? 'sand' : 'gold'}>{ROLE_LABELS[member.role] || member.role}</Badge> },
            { key: 'status', header: 'Statut', render: (member) => <Badge tone={member.status === 'active' ? 'gold' : 'dark'}>{STATUS_LABELS[member.status] || member.status}</Badge> },
            { key: 'actions', header: 'Actions', render: (member) => (
              <span className="flex flex-wrap gap-2">
                <Button size="sm" variant="outlineDark" loading={detailLoading} onClick={() => openMember(member, 'detail')}>Consulter</Button>
                <Button size="sm" variant="outlineDark" loading={detailLoading} onClick={() => openMember(member, 'edit')}>Modifier</Button>
                <Button size="sm" variant="danger" icon={Trash2} aria-label={`Supprimer ${member.name}`} onClick={() => setToDelete(member)} />
              </span>
            ) },
          ]} />
      </AsyncView>
      <PaginationControls meta={data?.meta} onPageChange={setPage} />

      <Modal open={!!editing} onClose={() => setEditing(null)} title={isEditing ? 'Modifier le membre' : 'Créer un membre'} size="md">
        {editing && <form onSubmit={handleSubmit(submit)} noValidate className="grid gap-4">
          <FormInput label="Nom complet" error={errors.name?.message} {...register('name', { required: 'Le nom est obligatoire.', minLength: { value: 3, message: '3 caractères minimum.' }, maxLength: { value: 120, message: '120 caractères maximum.' } })} />
          {!isEditing && <FormInput label="E-mail" type="email" error={errors.email?.message} {...register('email', { required: 'L’e-mail est obligatoire.', pattern: { value: EMAIL_RE, message: 'Format d’e-mail invalide.' }, maxLength: { value: 190, message: '190 caractères maximum.' } })} />}
          <FormInput label="Téléphone" type="tel" hint="Facultatif" error={errors.phone?.message} {...register('phone', { validate: (value) => !value || PHONE_RE.test(value) || 'Format de téléphone invalide.' })} />
          {!isEditing && <FormInput label="Mot de passe temporaire" type="password" autoComplete="new-password" hint="Au moins 8 caractères, avec lettres et chiffres." error={errors.password?.message} {...register('password', { required: 'Le mot de passe est obligatoire.', minLength: { value: 8, message: '8 caractères minimum.' }, validate: (value) => (/[A-Za-z]/.test(value) && /\d/.test(value)) || 'Le mot de passe doit contenir des lettres et des chiffres.' })} />}
          <div className="grid gap-4 sm:grid-cols-2">
            <FormInput as="select" label="Rôle" error={errors.role?.message} {...register('role', { required: 'Choisissez un rôle.' })}><option value="member">Membre</option><option value="editor">Éditeur</option><option value="admin">Administrateur</option></FormInput>
            <FormInput as="select" label="Statut" error={errors.status?.message} {...register('status')}><option value="active">Actif</option><option value="inactive">Inactif</option><option value="suspended">Suspendu</option></FormInput>
          </div>
          <div className="flex justify-end gap-3"><Button variant="outlineDark" onClick={() => setEditing(null)}>Annuler</Button><Button type="submit" loading={isSubmitting}>{isEditing ? 'Enregistrer' : 'Créer le membre'}</Button></div>
        </form>}
      </Modal>

      <Modal open={!!detail} onClose={() => setDetail(null)} title="Profil du membre" size="sm">
        {detail && <div>
          <div className="mb-4 grid h-16 w-16 place-items-center rounded-full bg-bark font-display text-3xl text-gold">{detail.name.split(' ').map((word) => word[0]).slice(-2).join('')}</div>
          <h3 className="text-3xl">{detail.name}</h3>
          <dl className="mt-4 grid gap-2 text-sm">{[['E-mail', detail.email], ['Téléphone', detail.phone || '—'], ['Ville', detail.city || '—'], ['Rôle', ROLE_LABELS[detail.role] || detail.role], ['Statut', STATUS_LABELS[detail.status] || detail.status], ['Inscrit le', formatDate(detail.joined ?? detail.created_at)]].map(([key, value]) => <div key={key} className="flex justify-between gap-3 border-b border-sand pb-1.5"><dt className="font-bold">{key}</dt><dd>{value}</dd></div>)}</dl>
        </div>}
      </Modal>
      <ConfirmDialog open={!!toDelete} danger title="Supprimer le membre" confirmLabel="Supprimer" message={`Supprimer le compte de « ${toDelete?.name} » ? Cette action est définitive.`} onCancel={() => setToDelete(null)} onConfirm={remove} />
    </>
  )
}
