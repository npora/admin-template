<script setup lang="ts">
import { translateRouteTitle } from '@/locales'
import { useI18n } from 'vue-i18n'

import { useRoute, useRouter } from 'vue-router'
import { computed } from 'vue'
import { storeToRefs } from 'pinia'

import { useDraftGuard } from '@/composables/useUnsavedChanges'
import { useAppStore } from '@/store/modules/app'
import { useTabsStore } from '@/store/modules/tabs'

import type { TabItem } from '@/store/modules/tabs/types'

const { t } = useI18n({ useScope: 'global' })

const route = useRoute()
const router = useRouter()

const tabsStore = useTabsStore()

const { tabs } = storeToRefs(tabsStore)
const { settings } = storeToRefs(useAppStore())

const activePath = computed(() => route.path)

function handleClick(path: string): void {
  if (path === route.path) {
    return
  }

  const tab = tabs.value.find((item) => item.path === path)
  void router.push(tab?.fullPath ?? path)
}

const canDiscard = useDraftGuard()

async function handleClose(path: string): Promise<void> {
  const index = tabs.value.findIndex((item) => item.path === path)
  if (index === -1 || tabs.value[index]?.fixed) return

  // 导航守卫允许离开后再删除标签，取消时保留当前实例和编辑内容。
  if (path === route.path) {
    const next = tabs.value[index + 1] ?? tabs.value[index - 1]
    if (await router.push(next?.fullPath ?? next?.path ?? '/')) return
  }
  tabsStore.removeTab(path)
}

async function handleRefresh(tab: TabItem): Promise<void> {
  if (route.path !== tab.path && (await router.push(tab.fullPath ?? tab.path))) return
  if (route.path === tab.path && (await canDiscard())) await tabsStore.refreshTab(tab.path)
}

async function handleContextCommand(
  command: string | number | object,
  tab: TabItem
): Promise<void> {
  if (command === 'refresh') {
    await handleRefresh(tab)
    return
  }

  if (command === 'close') return handleClose(tab.path)

  const currentFixed = tabs.value.some((item) => item.fixed && item.path === route.path)
  if (command === 'closeOthers') {
    if (!currentFixed && route.path !== tab.path && (await router.push(tab.fullPath ?? tab.path)))
      return
    tabsStore.removeOtherTabs(tab.path)
  }

  if (command === 'closeAll') {
    const first = tabs.value.find((item) => item.fixed)
    if (!currentFixed && (await router.push(first?.fullPath ?? first?.path ?? '/'))) return
    tabsStore.removeAllTabs()
  }
}
</script>

<template>
  <div class="app-tabs" :class="`app-tabs--${settings.layout.tabStyle}`">
    <div class="app-tabs__list">
      <ElDropdown
        v-for="item in tabs"
        :key="item.path"
        trigger="contextmenu"
        @command="(command) => handleContextCommand(command, item)"
      >
        <div class="app-tabs__item" :class="{ 'is-active': item.path === activePath }">
          <button
            class="app-tabs__trigger"
            type="button"
            :aria-current="item.path === activePath ? 'page' : undefined"
            @click="handleClick(item.path)"
          >
            <span class="app-tabs__title">{{ translateRouteTitle(item.title, item.name) }}</span>
          </button>
          <button
            v-if="!item.fixed"
            class="app-tabs__close"
            type="button"
            :aria-label="t('ui.closeTab', { value: translateRouteTitle(item.title, item.name) })"
            @click.stop="handleClose(item.path)"
          >
            ×
          </button>
        </div>

        <template #dropdown>
          <ElDropdownMenu>
            <ElDropdownItem command="refresh">{{ t('ui.refreshTab') }}</ElDropdownItem>

            <ElDropdownItem command="close" :disabled="item.fixed" divided>{{
              t('ui.closeCurrentTab')
            }}</ElDropdownItem>

            <ElDropdownItem command="closeOthers">{{ t('ui.closeOtherTabs') }}</ElDropdownItem>

            <ElDropdownItem command="closeAll">{{ t('ui.closeAllTabs') }}</ElDropdownItem>
          </ElDropdownMenu>
        </template>
      </ElDropdown>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use './index.scss';
</style>
