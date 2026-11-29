import { useSyncExternalStore } from "react";
import dictionary from "./ar.json";
const ar: Record<string, string> = dictionary;
let language = localStorage.getItem("pharmaos.lang") === "ar" ? "ar" : "fr";
const listeners = new Set<() => void>();
export function setLanguage(value: string) {
  const next = value === "ar" ? "ar" : "fr";
  document.documentElement.lang = next;
  document.documentElement.dir = next === "ar" ? "rtl" : "ltr";
  localStorage.setItem("pharmaos.lang", next);
  if (next !== language) {
    language = next;
    listeners.forEach((fn) => fn());
  }
}
export const locale = () => (language === "ar" ? "ar-MA" : "fr-MA");
export function useLocale() {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    () => language,
  );
}
// Only application-owned strings pass through t; product names and user-entered data are preserved.
export function t(source: string): string {
  if (language !== "ar") return source;
  const key = source.trim();
  const value = ar[key];
  if (value) return source.replace(key, value);
  return source;
}
export function errorText(message: unknown, status?: number) {
  const source = Array.isArray(message)
    ? message.join(" · ")
    : String(message || "Opération impossible");
  if (language !== "ar") return source;
  if (ar[source.trim()]) return t(source);
  if (status === 400)
    return "بيانات غير صالحة. تحقق من الحقول والكميات والمبالغ المطلوبة.";
  if (status === 401) return "انتهت الجلسة أو بيانات الدخول غير صحيحة.";
  if (status === 403) return "لا تملك الصلاحية المطلوبة لهذه العملية.";
  if (status === 404) return "العنصر المطلوب غير موجود.";
  if (status === 409)
    return "تعذر تنفيذ العملية بسبب تعارض. حدّث البيانات وأعد المحاولة بنفس الطلب.";
  return "تعذرت العملية أو الاتصال بالخادم. احتفظ بالطلب وأعد المحاولة دون إنشاء نسخة جديدة.";
}
