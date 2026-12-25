<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  User as UserIcon,
  BookMarked,
  History,
  Save,
  CheckCircle2,
  AlertCircle,
  Pencil,
  Link2,
  ShieldCheck,
  KeyRound,
  Sparkles
} from 'lucide-vue-next';
import { useAuthStore } from '@/stores/auth';
import { useUiStore } from '@/stores/ui';
import { fetchUserUpdateInfo, updateUserProfile, fetchMemberInfo } from '@/services/api';
import type { UserUpdateInfoResponse } from '@/services/types';
import { usePageTitle } from '@/composables/usePageTitle';
import { toast } from '@/composables/useToast';
import UiAvatar from '@/components/ui/UiAvatar.vue';
import UiSkeleton from '@/components/ui/UiSkeleton.vue';
import UiButton from '@/components/ui/UiButton.vue';
import UiEmptyState from '@/components/ui/UiEmptyState.vue';
import { cn } from '@/lib/utils';

usePageTitle('个人中心');

const auth = useAuthStore();
const ui = useUiStore();
const DEFAULT_AVATAR = 'https://s3.mangafunb.fun/user/cover/copymanga.png';

const profile = ref<UserUpdateInfoResponse | null>(null);
const nickname = ref('');
const avatar = ref('');
const gender = ref(0);
const blood = ref('-');
const loading = ref(true);
const saving = ref(false);
const status = ref<'idle' | 'success' | 'error'>('idle');
const message = ref('');
const showAvatarInput = ref(false);

const displayAvatar = computed(() => avatar.value || auth.user?.avatar || DEFAULT_AVATAR);

function registerDate(value?: string): string {
  if (!value) return '未知';
  const d = new Date(value);
  return `${d.getFullYear()} / ${d.getMonth() + 1} / ${d.getDate()}`;
}

watch(
  () => auth.token,
  async (tok) => {
    if (!tok) {
      loading.value = false;
      return;
    }
    loading.value = true;
    try {
      const res = await fetchUserUpdateInfo(tok);
      profile.value = res;
      nickname.value = res.info.nickname || res.info.username;
      avatar.value = res.info.avatar;
      gender.value = res.info.gender?.value ?? 0;
      blood.value = res.info.blood || '-';
    } catch {
      // Non-critical form preload
    } finally {
      loading.value = false;
    }
  },
  { immediate: true }
);

async function save() {
  if (!nickname.value.trim()) {
    status.value = 'error';
    message.value = '昵称不能为空';
    return;
  }
  saving.value = true;
  status.value = 'idle';
  try {
    await updateUserProfile({
      nickname: nickname.value.trim(),
      avatar: avatar.value.trim(),
      gender: gender.value,
      blood: blood.value === '-' ? '' : blood.value
    });
    const updated = await fetchMemberInfo();
    auth.setUser(updated);
    status.value = 'success';
    message.value = '资料已更新';
    toast.success('个人资料已保存');
    window.setTimeout(() => {
      status.value = 'idle';
    }, 3000);
  } catch (err: unknown) {
    status.value = 'error';
    message.value = err instanceof Error ? err.message : '保存失败，请稍后重试';
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <UiEmptyState
    v-if="!auth.isAuthenticated"
    title="登录后查看个人中心"
    description="管理昵称、头像与账号资料，同步你的书架和阅读历史"
    class-name="py-24"
  >
    <template #icon><UserIcon class="h-6 w-6" /></template>
    <template #action>
      <UiButton variant="primary" @click="ui.loginModalOpen = true">立即登录</UiButton>
    </template>
  </UiEmptyState>

  <div v-else class="mx-auto max-w-6xl space-y-6">
    <!-- Mesh gradient profile hero -->
    <section class="relative overflow-hidden rounded-[28px] ring-1 ring-line">
      <div
        class="relative h-32 bg-gradient-to-r from-accent/20 via-accent/10 to-signal/20 sm:h-40"
      >
        <div
          class="absolute -left-10 -top-16 h-56 w-56 rounded-full bg-accent/25 blur-3xl"
        />
        <div
          class="absolute right-10 -top-10 h-48 w-48 rounded-full bg-signal/25 blur-3xl"
        />
      </div>

      <div class="glass-panel rounded-none border-x-0 border-b-0 px-5 pb-6 pt-0 sm:px-8">
        <div class="flex flex-col items-center gap-4 text-center sm:flex-row sm:items-end sm:text-left">
          <div class="relative -mt-12 shrink-0">
            <div class="h-24 w-24 overflow-hidden rounded-full bg-surface ring-4 ring-surface shadow-panel sm:h-28 sm:w-28">
              <UiAvatar :src="displayAvatar" :name="nickname" class-name="h-full w-full" />
            </div>
            <span
              class="absolute bottom-1 right-1 flex h-7 w-7 items-center justify-center rounded-full bg-complete text-white ring-4 ring-surface"
            >
              <ShieldCheck class="h-3.5 w-3.5" />
            </span>
          </div>

          <div class="min-w-0 flex-1 pb-1 sm:pt-3">
            <h1 class="truncate text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              {{ nickname || auth.user?.nickname || auth.user?.username || '漫友' }}
            </h1>
            <p class="mt-1 text-xs text-ink-3 sm:text-sm">
              @{{ profile?.info.username || auth.user?.username }} · 注册于
              {{ registerDate(auth.user?.datetime_created) }}
            </p>
          </div>

          <div class="flex gap-2 pb-1">
            <RouterLink
              to="/bookshelf"
              class="flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-xs font-semibold text-on-accent shadow-glow-sm transition hover:bg-accent-hi"
            >
              <BookMarked class="h-3.5 w-3.5" />
              我的书架
            </RouterLink>
            <RouterLink
              to="/history"
              class="flex items-center gap-1.5 rounded-full bg-elevated px-4 py-2 text-xs font-semibold text-ink-2 transition hover:text-accent"
            >
              <History class="h-3.5 w-3.5" />
              阅读历史
            </RouterLink>
          </div>
        </div>
      </div>
    </section>

    <!-- Bento workspace -->
    <div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
      <div class="glass-panel p-5 sm:p-7 lg:col-span-8">
        <div v-if="loading" class="space-y-5">
          <div v-for="i in 4" :key="i" class="space-y-2">
            <UiSkeleton class-name="h-3 w-16 rounded" />
            <UiSkeleton class-name="h-11 w-full rounded-xl" />
          </div>
        </div>

        <form v-else class="space-y-6" @submit.prevent="save">
          <div class="flex items-center justify-between border-b border-line pb-4">
            <div>
              <h2 class="text-base font-bold text-ink">基本资料</h2>
              <p class="mt-0.5 text-xs text-ink-3">这些信息会显示在你的评论与书架中</p>
            </div>
            <span class="flex h-8 w-8 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <Pencil class="h-4 w-4" />
            </span>
          </div>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label class="block">
              <span class="mb-1.5 block text-xs font-semibold text-ink-2">用户名</span>
              <input
                readonly
                disabled
                :value="profile?.info.username || auth.user?.username || ''"
                class="input-base cursor-not-allowed text-xs text-ink-3 opacity-75"
              />
              <span class="mt-1 block text-[11px] text-ink-3">用户名用于登录，不可修改</span>
            </label>

            <label class="block">
              <span class="mb-1.5 block text-xs font-semibold text-ink-2">昵称</span>
              <input
                v-model="nickname"
                placeholder="输入昵称"
                class="input-base text-xs"
              />
            </label>

            <label class="block">
              <span class="mb-1.5 block text-xs font-semibold text-ink-2">性别</span>
              <select v-model.number="gender" class="input-base cursor-pointer text-xs">
                <template v-if="profile?.genders?.length">
                  <option v-for="g in profile.genders" :key="g.key" :value="g.key">
                    {{ g.value }}
                  </option>
                </template>
                <template v-else>
                  <option :value="0">未知</option>
                  <option :value="1">男</option>
                  <option :value="2">女</option>
                </template>
              </select>
            </label>

            <label class="block">
              <span class="mb-1.5 block text-xs font-semibold text-ink-2">血型</span>
              <select v-model="blood" class="input-base cursor-pointer text-xs">
                <template v-if="profile?.bloods?.length">
                  <option v-for="b in profile.bloods" :key="b.key" :value="b.key">
                    {{ b.value }}
                  </option>
                </template>
                <template v-else>
                  <option value="-">未知</option>
                  <option value="A">A</option>
                  <option value="B">B</option>
                  <option value="AB">AB</option>
                  <option value="O">O</option>
                </template>
              </select>
            </label>
          </div>

          <div class="space-y-3 border-t border-line pt-5">
            <span class="block text-xs font-semibold text-ink-2">个人头像</span>
            <div class="flex flex-wrap items-center gap-4 rounded-2xl bg-elevated/60 p-3.5">
              <div class="h-14 w-14 overflow-hidden rounded-full ring-2 ring-line">
                <UiAvatar :src="displayAvatar" :name="nickname" class-name="h-full w-full" />
              </div>
              <UiButton
                type="button"
                variant="soft"
                size="sm"
                @click="showAvatarInput = !showAvatarInput"
              >
                <Link2 class="h-3.5 w-3.5" />
                {{ showAvatarInput ? '收起链接输入' : '更换头像链接' }}
              </UiButton>
            </div>

            <input
              v-if="showAvatarInput"
              v-model="avatar"
              placeholder="https://… 头像图片地址"
              class="input-base text-xs"
            />

            <p class="text-[11px] leading-relaxed text-ink-3">
              支持 jpg / png，大小不超过 500KB。头像 30 天内仅可修改一次。
            </p>
          </div>

          <p
            v-if="status !== 'idle'"
            :class="
              cn(
                'flex items-center gap-2 rounded-2xl px-3.5 py-2.5 text-xs font-medium',
                status === 'success' ? 'bg-complete/10 text-complete' : 'bg-danger/10 text-danger'
              )
            "
          >
            <CheckCircle2 v-if="status === 'success'" class="h-4 w-4" />
            <AlertCircle v-else class="h-4 w-4" />
            {{ message }}
          </p>

          <div class="flex justify-end border-t border-line pt-5">
            <UiButton type="submit" variant="primary" :loading="saving">
              <Save v-if="!saving" class="h-3.5 w-3.5" />
              保存修改
            </UiButton>
          </div>
        </form>
      </div>

      <aside class="space-y-4 lg:col-span-4">
        <div class="glass-panel space-y-4 p-5">
          <div class="flex items-center gap-2 text-sm font-bold text-ink">
            <KeyRound class="h-4 w-4 text-accent" />
            账号信息
          </div>
          <dl class="space-y-3 text-xs">
            <div class="flex items-center justify-between gap-3">
              <dt class="text-ink-3">登录用户名</dt>
              <dd class="truncate font-medium text-ink">
                {{ profile?.info.username || auth.user?.username || '-' }}
              </dd>
            </div>
            <div v-if="auth.user?.user_id" class="flex items-center justify-between gap-3">
              <dt class="text-ink-3">用户 ID</dt>
              <dd class="truncate font-mono text-ink-2">{{ auth.user.user_id }}</dd>
            </div>
            <div class="flex items-center justify-between gap-3">
              <dt class="text-ink-3">注册时间</dt>
              <dd class="tabular-nums text-ink-2">{{ registerDate(auth.user?.datetime_created) }}</dd>
            </div>
          </dl>
        </div>

        <div class="glass-panel space-y-3 p-5">
          <div class="flex items-center gap-2 text-sm font-bold text-ink">
            <Sparkles class="h-4 w-4 text-signal-text" />
            温馨提示
          </div>
          <ul class="space-y-2.5 text-xs leading-relaxed text-ink-3">
            <li class="flex gap-2">
              <span class="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
              昵称与头像修改后会同步展示在你的作品评论中。
            </li>
            <li class="flex gap-2">
              <span class="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-signal-text" />
              书架收藏与阅读进度默认与云端账号同步，可在「阅读历史」切换查看本地断点。
            </li>
          </ul>
        </div>
      </aside>
    </div>
  </div>
</template>
