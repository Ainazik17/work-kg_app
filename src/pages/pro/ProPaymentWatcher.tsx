import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useDispatch } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { useToast } from '../../../App'
import { useLazyGetProPaymentQuery, workKgApi } from '../../store/store'
import { ProPayment } from '../../../types'
import { Button, fmtNum, haptic, Sheet } from '../../ui/wk'
import { clearPending, fmtDate, PendingPro, readPending } from './proPending'

const POLL_MS = 4000
const RECHECK_EVENT = 'wk-pro-recheck'

/** Текущая незавершённая оплата (для баннера «Проверяем оплату» на странице PRO) */
export const usePendingProPayment = (_telegramId: number) => {
	const [payment, setPayment] = useState<PendingPro | null>(() => readPending())
	useEffect(() => {
		const sync = () => setPayment(readPending())
		window.addEventListener('wk-pro-pending', sync)
		return () => window.removeEventListener('wk-pro-pending', sync)
	}, [])
	const recheck = useCallback(() => {
		haptic.impact('light')
		window.dispatchEvent(new Event(RECHECK_EVENT))
	}, [])
	return { payment, recheck }
}

/**
 * Висит в корне приложения. После возврата с оплаты повторно проверяет статус платежа на бэкенде
 * (PRO включает только подтверждение от Finik), и при успехе показывает поздравление на любом экране.
 */
export const ProPaymentWatcher: React.FC<{ telegramId: number }> = ({ telegramId }) => {
	const dispatch = useDispatch()
	const navigate = useNavigate()
	const { showToast } = useToast()
	const [check] = useLazyGetProPaymentQuery()
	const [pending, setPending] = useState<PendingPro | null>(() => readPending())
	const [done, setDone] = useState<ProPayment | null>(null)
	const busy = useRef(false)

	useEffect(() => {
		const sync = () => setPending(readPending())
		window.addEventListener('wk-pro-pending', sync)
		return () => window.removeEventListener('wk-pro-pending', sync)
	}, [])

	const poll = useCallback(async () => {
		const p = readPending()
		if (!p || busy.current || document.visibilityState !== 'visible') return
		busy.current = true
		try {
			const res = await check({ tid: telegramId, paymentId: p.paymentId }).unwrap()
			if (res.status === 'SUCCESS') {
				clearPending()
				dispatch(workKgApi.util.invalidateTags(['Subscription', 'User', 'Referral']))
				haptic.notify('success')
				setDone(res)
			} else if (res.status === 'FAILED' || res.status === 'CANCELED') {
				clearPending()
				dispatch(workKgApi.util.invalidateTags(['Subscription']))
				showToast('Оплата не прошла. Деньги не списаны — попробуйте ещё раз', 'error')
			} else if (res.status === 'EXPIRED') {
				clearPending()
				showToast('Оплата не была завершена. Если деньги списались, PRO включится автоматически', 'info')
			}
		} catch (e: any) {
			// Платёж не найден — забываем его. Сетевая ошибка — просто попробуем снова, PRO не трогаем.
			if (e?.status === 404) clearPending()
		} finally {
			busy.current = false
		}
	}, [telegramId])

	useEffect(() => {
		if (!pending) return
		poll()
		const id = window.setInterval(poll, POLL_MS)
		const onVisible = () => document.visibilityState === 'visible' && poll()
		document.addEventListener('visibilitychange', onVisible)
		window.addEventListener('focus', onVisible)
		window.addEventListener(RECHECK_EVENT, poll)
		return () => {
			window.clearInterval(id)
			document.removeEventListener('visibilitychange', onVisible)
			window.removeEventListener('focus', onVisible)
			window.removeEventListener(RECHECK_EVENT, poll)
		}
	}, [pending, poll])

	return (
		<Sheet
			open={!!done}
			onClose={() => setDone(null)}
			title='Поздравляем! 🎉'
			subtitle={
				done
					? `Ваша подписка WORK KG PRO успешно ${done.renewal ? 'продлена' : 'активирована'}` +
						(done.subscriptionEndDate ? ` и действует до ${fmtDate(done.subscriptionEndDate)}.` : '.')
					: undefined
			}
		>
			{!!done?.bonusPoints && (
				<div className='wk-balance' style={{ padding: 18 }}>
					<div style={{ fontSize: 12.5, opacity: 0.7 }}>Вам начислен бонус</div>
					<div style={{ fontSize: 28, fontWeight: 800, letterSpacing: '-.03em', marginTop: 2 }}>
						+{fmtNum(done.bonusPoints)} баллов
					</div>
					<div style={{ fontSize: 14, opacity: 0.8 }}>
					Баланс обновлён. Баллы — в Профиле, раздел «Мои баллы»: ими можно поднять анкету в ТОП (100 баллов = 24
					часа)
				</div>
				</div>
			)}
			<Button
				variant='red'
				block
				style={{ marginTop: 18 }}
				onClick={() => {
					setDone(null)
					navigate(done?.bonusPoints ? '/bonuses' : '/subscription')
				}}
			>
				{done?.bonusPoints ? 'Мои баллы' : 'Отлично'}
			</Button>
		</Sheet>
	)
}
