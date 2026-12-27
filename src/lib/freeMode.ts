import { useGetSubscriptionStatusQuery } from '../store/store'

/**
 * Бесплатный режим: PRO, тарифы и цены в приложении скрыты.
 * Включается в админке (Настройки → Тарифы). Пока статус не загружен — считаем, что включён, чтобы цены не мелькали.
 */
export const useFreeMode = (telegramId: number) => {
	const { data } = useGetSubscriptionStatusQuery(telegramId, { skip: !telegramId })
	return data?.freeMode !== false
}
