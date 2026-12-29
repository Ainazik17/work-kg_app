// Приглашение друзей: +баллы за каждого, с 50 баллов — поднять своё резюме или вакансию в топ
import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Briefcase, Rocket, Send, User as UserIcon } from 'lucide-react'
import { useToast } from '../../../App'
import {
	useBoostResumeMutation,
	useBoostVacancyMutation,
	useGetPointsBalanceQuery,
	useGetReferralInfoQuery,
	useGetUserResumesQuery,
	useGetUserVacanciesQuery,
} from '../../store/store'
import { Button, Panel, Sheet, SheetOption, Skeleton, haptic, plural } from '../../ui/wk'

const POINTS: [string, string, string] = ['балл', 'балла', 'баллов']
const tg = (window as any).Telegram?.WebApp

type Item = { id: number; type: 'res' | 'vac'; title: string; boosted: boolean }

const InviteCard: React.FC<{ telegramId: number; tab: 'worker' | 'employer' }> = ({ telegramId, tab }) => {
	const navigate = useNavigate()
	const { showToast } = useToast()
	// Друг мог зарегистрироваться, пока приложение открыто, — при заходе на экран берём свежие данные
	const { data: info } = useGetReferralInfoQuery(telegramId, { refetchOnMountOrArgChange: true })
	const { data: points } = useGetPointsBalanceQuery(telegramId, { refetchOnMountOrArgChange: true })
	const [open, setOpen] = useState(false)

	if (!info || !points) return <Skeleton height={190} radius={22} />

	const reward = info.rewardPerReferral || 20
	const cost = info.boostCost ?? 50
	const balance = points.balance
	const enough = balance >= cost
	const friends = Math.ceil((cost - balance) / reward)

	const invite = async () => {
		haptic.impact('light')
		const text = 'Работа и сотрудники в Кыргызстане — WORK KG прямо в Telegram, бесплатно'
		if (tg?.initData && tg.openTelegramLink) {
			tg.openTelegramLink(
				`https://t.me/share/url?url=${encodeURIComponent(info.referralLink)}&text=${encodeURIComponent(text)}`,
			)
			return
		}
		try {
			await navigator.clipboard.writeText(info.referralLink)
			showToast('Ссылка скопирована', 'success')
		} catch {
			showToast('Не удалось скопировать ссылку', 'error')
		}
	}

	return (
		<Panel style={{ padding: 18 }}>
			<div className='flex items-start justify-between' style={{ gap: 12 }}>
				<div className='wk-h3'>
					Пригласите друга: +{reward}
				</div>
				<div style={{ fontWeight: 800, whiteSpace: 'nowrap' }}>
					{balance} {plural(balance, POINTS)}
				</div>
			</div>
			<div className='wk-xs' style={{ marginTop: 6 }}>
				{enough
					? `Хватает, чтобы поднять резюме или вакансию в топ на 24 часа — ${cost} баллов`
					: `Ещё ${friends} ${plural(friends, ['друг', 'друга', 'друзей'])} — и можно поднять резюме или вакансию в топ на 24 часа`}
			</div>
			<div className='wk-badge__track' style={{ background: 'var(--track)' }}>
				<div
					className='wk-badge__fill'
					style={{ background: 'var(--brand)', width: `${Math.min(100, (balance / cost) * 100)}%` }}
				/>
			</div>
			<div className='flex' style={{ gap: 8, marginTop: 14 }}>
				<Button variant={enough ? 'line' : 'red'} size='sm' block onClick={invite}>
					<Send size={16} strokeWidth={1.8} /> Пригласить
				</Button>
				<Button variant={enough ? 'red' : 'line'} size='sm' block onClick={() => setOpen(true)}>
					<Rocket size={16} strokeWidth={1.8} /> В топ
				</Button>
			</div>
			<button type='button' className='wk-link' style={{ marginTop: 12 }} onClick={() => navigate('/bonuses')}>
				Приглашено: {info.referralsCount} · история баллов
			</button>
			<Sheet
				open={open}
				onClose={() => setOpen(false)}
				title='Поднять в топ'
				subtitle={`${cost} баллов за 24 часа · у вас ${balance}`}
			>
				{open && (
					<BoostList
						telegramId={telegramId}
						tab={tab}
						enough={enough}
						cost={cost}
						onInvite={invite}
						onDone={() => setOpen(false)}
					/>
				)}
			</Sheet>
		</Panel>
	)
}

const BoostList: React.FC<{
	telegramId: number
	tab: 'worker' | 'employer'
	enough: boolean
	cost: number
	onInvite: () => void
	onDone: () => void
}> = ({ telegramId, tab, enough, cost, onInvite, onDone }) => {
	const navigate = useNavigate()
	const { showToast } = useToast()
	const { data: resumes, isLoading: l1 } = useGetUserResumesQuery(telegramId, { refetchOnMountOrArgChange: true })
	const { data: vacancies, isLoading: l2 } = useGetUserVacanciesQuery(telegramId, { refetchOnMountOrArgChange: true })
	const [boostResume, { isLoading: b1 }] = useBoostResumeMutation()
	const [boostVacancy, { isLoading: b2 }] = useBoostVacancyMutation()
	const [picked, setPicked] = useState<Item | null>(null)

	if (l1 || l2) return <Skeleton height={140} radius={18} />

	const res: Item[] = (resumes ?? [])
		.filter((r) => r.isActive)
		.map((r) => ({ id: r.id, type: 'res', title: r.name, boosted: !!r.boosted }))
	const vac: Item[] = (vacancies ?? [])
		.filter((v) => v.isActive)
		.map((v) => ({ id: v.id, type: 'vac', title: v.title, boosted: !!v.boosted }))
	const items = tab === 'employer' ? [...vac, ...res] : [...res, ...vac]

	if (!items.length)
		return (
			<>
				<p className='wk-note'>Нет активных объявлений. Разместите резюме или вакансию — и их можно будет поднять.</p>
				<Button variant='red' block style={{ marginTop: 14 }} onClick={() => navigate('/profile')}>
					Мои объявления
				</Button>
			</>
		)

	const boost = async () => {
		if (!picked) return
		try {
			await (picked.type === 'res' ? boostResume : boostVacancy)({ id: picked.id, tid: telegramId }).unwrap()
			haptic.notify('success')
			showToast('Подняли в топ на 24 часа', 'success')
			onDone()
		} catch (e: any) {
			showToast(e?.data?.message || 'Не получилось. Проверьте интернет', 'error')
		}
	}

	return (
		<>
			{items.map((i) => (
				<SheetOption
					key={`${i.type}${i.id}`}
					icon={i.type === 'res' ? <UserIcon size={20} strokeWidth={1.8} /> : <Briefcase size={20} strokeWidth={1.8} />}
					title={i.title}
					subtitle={i.boosted ? 'Уже в топе' : i.type === 'res' ? 'Резюме' : 'Вакансия'}
					disabled={i.boosted}
					selected={picked?.id === i.id && picked.type === i.type}
					onClick={() => setPicked(i)}
				/>
			))}
			{enough ? (
				<Button variant='red' block style={{ marginTop: 14 }} disabled={!picked} loading={b1 || b2} onClick={boost}>
					{picked ? `Поднять за ${cost} баллов` : 'Выберите объявление'}
				</Button>
			) : (
				<Button variant='red' block style={{ marginTop: 14 }} onClick={onInvite}>
					Не хватает баллов — пригласить друга
				</Button>
			)}
		</>
	)
}

export default InviteCard
