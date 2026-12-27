import React, { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useToast } from '../../../App'
import {
	useCreatePaymentMutation,
	useGetProPaymentsQuery,
	useGetProPlansQuery,
	useGetSubscriptionStatusQuery,
	useTrackProEventMutation,
} from '../../store/store'
import { ProPayment, ProPlan, ProPlanType } from '../../../types'
import { fmtNum, Loader, Panel, plural, ScreenHeader, SectionHead, SheetOption, StatusPill } from '../../ui/wk'
import { useFreeMode } from '../../lib/freeMode'
import { usePendingProPayment } from './ProPaymentWatcher'
import { fmtShortDate, savePending } from './proPending'

const tg = (window as any).Telegram?.WebApp

const PLAN_ICON: Partial<Record<ProPlanType, string>> = {
	ONE_MONTH: '🔥',
	THREE_MONTHS: '💎',
	SIX_MONTHS: '🚀',
}

const STATUS_TEXT: Record<ProPayment['status'], string> = {
	SUCCESS: 'Оплачено',
	PENDING: 'Ожидает оплаты',
	FAILED: 'Не прошла',
	CANCELED: 'Отменена',
	EXPIRED: 'Не оплачена',
	REFUNDED: 'Возврат',
}

export const ProPage: React.FC<{ telegramId: number }> = ({ telegramId }) => {
	const navigate = useNavigate()
	const { showToast } = useToast()

	const { data: status, isLoading: pageLoading } = useGetSubscriptionStatusQuery(telegramId)
	const { data: plans = [], isLoading: plansLoading } = useGetProPlansQuery()
	const { data: payments = [] } = useGetProPaymentsQuery(telegramId)
	const [createPayment, { isLoading: isMutationLoading }] = useCreatePaymentMutation()
	const [track] = useTrackProEventMutation()
	const pending = usePendingProPayment(telegramId)
	const freeMode = useFreeMode(telegramId)
	const [buying, setBuying] = useState<ProPlanType | null>(null)

	useEffect(() => {
		if (pageLoading || freeMode) return
		track({ tid: telegramId, event: 'PAGE_VIEW' }).catch(() => {})
	}, [telegramId, pageLoading, freeMode])

	const buy = async (p: ProPlan) => {
		setBuying(p.planType)
		track({ tid: telegramId, event: 'PLAN_SELECT', planType: p.planType }).catch(() => {})
		try {
			const res = await createPayment({ tid: telegramId, planType: p.planType }).unwrap()
			if (res?.paymentUrl) {
				savePending({ paymentId: res.paymentId, planType: p.planType })
				if (tg?.openLink) tg.openLink(res.paymentUrl, { try_instant_view: false })
				else window.location.href = res.paymentUrl
			}
		} catch (e) {
			showToast('Ошибка при формировании оплаты', 'error')
		} finally {
			setBuying(null)
		}
	}

	if (pageLoading || plansLoading) return <Loader />

	// Бесплатный режим: страница тарифов скрыта, в т.ч. по старым ссылкам из бота
	if (freeMode) return <Navigate to='/' replace />

	const active = !!status?.hasActiveSubscription

	return (
		<div className='wk-screen wk-enter text-left'>
			<ScreenHeader
				title='PRO'
				subtitle='Пишите работодателям и сотрудникам без лимита'
				onBack={() => navigate(-1)}
			/>

			{/* Статус */}
			<div
				className='wk-balance'
				style={{
					background: active
						? 'linear-gradient(140deg, #052E22, #0E9F6E)'
						: 'linear-gradient(140deg, #0F0F14, #3F3F46)',
				}}
			>
				<div style={{ fontSize: 12.5, opacity: 0.7 }}>Статус</div>
				<div style={{ fontSize: 28, fontWeight: 800, letterSpacing: '-.03em', marginTop: 4 }}>
					{active ? `PRO · ${status?.planTitle ?? ''}` : 'Базовый доступ'}
				</div>
				<div style={{ fontSize: 14, opacity: 0.8, marginTop: 6 }}>
					{active
						? `С ${fmtShortDate(status?.startDate)} до ${fmtShortDate(status?.endDate)} · осталось ${status?.daysLeft} ${plural(status?.daysLeft || 0, ['день', 'дня', 'дней'])}`
						: 'Бесплатно: 3 контакта в день'}
				</div>
			</div>

			{pending.payment && (
				<Panel style={{ marginTop: 14 }}>
					<div className='flex items-center' style={{ gap: 12 }}>
						<span className='wk-spinner' />
						<div className='flex-1'>
							<div style={{ fontWeight: 600 }}>Проверяем оплату…</div>
							<div className='wk-xs' style={{ marginTop: 2 }}>
								PRO включится автоматически после подтверждения
							</div>
						</div>
						<button className='wk-btn wk-btn--line wk-btn--xs' onClick={pending.recheck}>
							Проверить
						</button>
					</div>
				</Panel>
			)}

			<SectionHead title={active ? 'Продлить' : 'Тарифы'} />
			<div className='wk-stack'>
				{plans.map((p) => {
					const isThisPlanLoading = isMutationLoading && buying === p.planType
					const isCurrent = active && status?.planType === p.planType
					return (
						<SheetOption
							key={p.planType}
							icon={PLAN_ICON[p.planType] ?? '⭐️'}
							iconBg={p.planType === 'THREE_MONTHS' ? 'var(--brand-soft)' : 'var(--track)'}
							title={
								<span className='flex items-center gap-2'>
									{p.title}
									{p.badge && (
										<StatusPill tone={p.planType === 'THREE_MONTHS' ? 'brand' : 'ok'}>{p.badge}</StatusPill>
									)}
								</span>
							}
							subtitle={
								<>
									<span style={{ color: 'var(--brand)', fontWeight: 600 }}>
										+{fmtNum(p.bonusPoints)} бонусных баллов
									</span>
									{' · '}
									{p.days} дней{isCurrent ? ' · ваш тариф' : ''}
								</>
							}
							selected={isCurrent}
							disabled={isMutationLoading && !isThisPlanLoading}
							onClick={() => buy(p)}
							right={
								isThisPlanLoading ? (
									<span className='wk-spinner' />
								) : (
									<span style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{fmtNum(p.price)} сом</span>
								)
							}
						/>
					)
				})}
			</div>
			{active && (
				<div className='wk-xs' style={{ marginTop: 10 }}>
					Дни добавятся к оставшимся {status?.daysLeft} {plural(status?.daysLeft || 0, ['дню', 'дням', 'дням'])}
				</div>
			)}

			<SectionHead title='Что даёт PRO' />
			<Panel className='space-y-4'>
				<BenefitItem icon='🔓' title='Контакты без лимита' desc='Смотрите номера всех работодателей без ограничений' />
				<BenefitItem icon='⚡' title='Без очереди' desc='Мгновенная модерация ваших публикаций' />
				<BenefitItem icon='🎁' title='Бонусные баллы' desc='Начисляются сразу после оплаты' />
			</Panel>

			{payments.length > 0 && (
				<>
					<SectionHead title='История платежей' />
					<Panel className='space-y-4'>
						{payments.slice(0, 20).map((p) => (
							<div key={p.paymentId} className='flex items-start justify-between' style={{ gap: 12 }}>
								<div className='min-w-0'>
									<div style={{ fontWeight: 600 }}>PRO · {p.planTitle}</div>
									<div className='wk-xs' style={{ marginTop: 2 }}>
										{fmtShortDate(p.completedAt || p.createdAt)}
										{p.status === 'SUCCESS' && p.renewal ? ' · продление' : ''}
										{p.status === 'SUCCESS' && p.bonusPoints ? ` · +${fmtNum(p.bonusPoints)} баллов` : ''}
									</div>
								</div>
								<div style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
									<div style={{ fontWeight: 700 }}>{fmtNum(p.amount)} сом</div>
									<div className='wk-xs' style={{ marginTop: 2 }}>{STATUS_TEXT[p.status]}</div>
								</div>
							</div>
						))}
					</Panel>
				</>
			)}
		</div>
	)
}

const BenefitItem = ({ icon, title, desc }: { icon: string; title: string; desc: string }) => (
	<div className='flex items-start' style={{ gap: 14 }}>
		<span
			className='flex items-center justify-center shrink-0'
			style={{ width: 42, height: 42, borderRadius: 14, background: 'var(--soft)', fontSize: 20 }}
		>
			{icon}
		</span>
		<div>
			<div style={{ fontWeight: 600 }}>{title}</div>
			<div className='wk-xs' style={{ marginTop: 2 }}>
				{desc}
			</div>
		</div>
	</div>
)
