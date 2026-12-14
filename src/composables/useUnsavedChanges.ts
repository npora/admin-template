import {
  computed,
  inject,
  onScopeDispose,
  provide,
  ref,
  shallowReactive,
  watch,
  type InjectionKey
} from 'vue'
import { ElMessageBox } from 'element-plus'
import { useRouter } from 'vue-router'
import { t } from '@/locales'
import { useViewsStore } from '@/store/modules/views'

const formsKey: InjectionKey<Set<() => boolean>> = Symbol('page forms')

const guardKey: InjectionKey<() => boolean | Promise<boolean>> = Symbol('discard changes')

export function confirmDiscard() {
  return ElMessageBox.confirm(t('ui.unsavedChanges'), t('ui.discardChanges'), {
    type: 'warning',
    confirmButtonText: t('ui.discardChanges'),
    cancelButtonText: t('ui.cancel'),
    closeOnClickModal: false
  }).then(
    () => true,
    () => false
  )
}

/** 页面只登记脏状态，表单内容（尤其密码）始终留在组件内。 */
export function useUnsavedChanges(changed: () => boolean) {
  const forms = inject(formsKey, null)
  forms?.add(changed)
  onScopeDispose(() => forms?.delete(changed))
}

export function useDraftGuard() {
  return inject(guardKey, () => true)
}

export function provideDraftGuard(confirm = confirmDiscard) {
  const forms = shallowReactive(new Set<() => boolean>())
  provide(formsKey, forms)
  const dirty = computed(() => Array.from(forms).some((changed) => changed()))
  const canDiscard = () => !dirty.value || confirm()
  provide(guardKey, canDiscard)
  const router = useRouter()
  const views = useViewsStore()
  const beforeUnload = (event: BeforeUnloadEvent) => {
    event.preventDefault()
    event.returnValue = true
  }
  watch(
    dirty,
    (changed, _, cleanup) => {
      if (!changed || typeof window === 'undefined') return
      window.addEventListener('beforeunload', beforeUnload)
      cleanup(() => window.removeEventListener('beforeunload', beforeUnload))
    },
    { flush: 'sync' }
  )

  // 退出或凭证失效已经清空会话，不得阻止跳转登录页。
  const stopGuard = router.beforeResolve((to, from) => {
    if (to.path !== from.path && views.getViewName(from.path)) return canDiscard()
  })
  const stopCleanup = router.afterEach((to, from, failure) => {
    // 导航取消或加载失败时保留原表单；确认离开时移除实例，保留标签。
    if (!failure && to.path !== from.path && dirty.value) views.removeView(from.path)
  })
  onScopeDispose(stopGuard)
  onScopeDispose(stopCleanup)
}

export function useFormChanges(read: () => unknown, active: () => boolean = () => true) {
  const saved = ref<string>()
  const changed = () =>
    active() && saved.value !== undefined && JSON.stringify(read()) !== saved.value
  useUnsavedChanges(changed)
  return {
    reset() {
      saved.value = JSON.stringify(read())
    },
    confirm() {
      return !changed() || confirmDiscard()
    }
  }
}
