// Незавершённая оплата PRO: пользователь ушёл в браузер на страницу Finik и вернётся в Mini App.
// Храним её, чтобы после возврата перепроверить статус и показать результат на любом экране.
const KEY = 'wk_pro_pending'
const TTL_MS = 2 * 60 * 60 * 1000 // дольше 2 часов не ждём — дальше смотрим историю платежей

export interface PendingPro {
	paymentId: string
	planType: string
	at: number
}

export const savePending = (p: Omit<PendingPro, 'at'>) => {
	try {
		localStorage.setItem(KEY, JSON.stringify({ ...p, at: Date.now() }))
		window.dispatchEvent(new Event('wk-pro-pending'))
	} catch {}
}

export const readPending = (): PendingPro | null => {
	try {
		const raw = localStorage.getItem(KEY)
		if (!raw) return null
		const p = JSON.parse(raw) as PendingPro
		if (!p?.paymentId || Date.now() - p.at > TTL_MS) {
			localStorage.removeItem(KEY)
			return null
		}
		return p
	} catch {
		return null
	}
}

export const clearPending = () => {
	try {
		localStorage.removeItem(KEY)
		window.dispatchEvent(new Event('wk-pro-pending'))
	} catch {}
}

export const fmtDate = (s?: string | null) =>
	s ? new Date(s).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }) : '—'

export const fmtShortDate = (s?: string | null) =>
	s ? new Date(s).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—'
