/**
 * Wrapped push'unun rotası. 3.0.1'in eski paketi bilinmeyen `/wrapped`'i
 * "Bu sayfa bulunamadı" ekranına götürür; bu rota eski pakette ana sayfayı açar
 * (fazla parametre yok sayılır), yeni pakette notificationTarget onu `/wrapped`'e çevirir.
 */
export const WRAPPED_PUSH_ROUTE = '/(tabs)?wrapped=2026';
export const WRAPPED_ROUTE = '/wrapped';
