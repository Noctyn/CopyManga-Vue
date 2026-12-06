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
  ShieldCheck
} from 'lucide-vue-next';
import { useAuthStore } from '@/stores/auth';
import { useUiStore } from '@/stores/ui';
import { fetchUserUpdateInfo, updateUserProfile, fetchMemberInfo } from '@/services/api';
import type { UserUpdateInfoResponse } from '@/services/types';
import { usePageTitle } from '@/composables/usePageTitle';
import { toast } from '@/composables/useToast';
import UiAvatar from '@/components/ui/UiAvatar.vue';
import UiSkeleton from '@/components/ui/UiSkeleton.vue';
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
  <div
    v-if="!auth.isAuthenticated"
    class="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-surface/50 px-6 py-24 text-center"
  >
    <UserIcon class="mb-3 h-7 w-7 text-ink-3" />
    <p class="text-body font-semibold text-ink">登录后查看个人中心</p>
    <p class="mt-1.5 text-caption text-ink-3">管理昵称、头像与账号资料</p>
    <button
      type="button"
      class="mt-5 rounded-xl bg-accent px-5 py-2.5 text-caption font-semibold text-on-accent"
      @click="ui.loginModalOpen = true"
    >
      立即登录
    </button>
  </div>

  <div v-else class="mx-auto max-w-4xl space-y-5">
    <!-- Hero -->
    <div class="panel relative overflow-hidden">
      <div class="h-24 border-b border-line bg-gradient-to-r from-accent/20 via-elevated to-surface" />
      <div class="relative -mt-12 flex flex-col items-center gap-4 px-6 pb-6 sm:flex-row sm:items-end">
        <div class="relative shrink-0">
          <div class="h-24 w-24 overflow-hidden rounded-full border-4 border-surface">
            <UiAvatar :src="displayAvatar" :name="nickname" class-name="h-full w-full" />
          </div>
          <span
            class="absolute bottom-1 right-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-surface bg-complete text-white"
          >
            <ShieldCheck class="h-3 w-3" />
          </span>
        </div>

        <div class="flex-1 pb-1 text-center sm:text-left">
          <h1 class="text-xl font-bold tracking-tight text-ink sm:text-2xl">
            {{ nickname || auth.user?.nickname || auth.user?.username || '漫友' }}
          </h1>
          <p class="mt-1 text-caption text-ink-3">
            @{{ profile?.info.username || auth.user?.username }} · 注册于
            {{ registerDate(auth.user?.datetime_created) }}
          </p>
        </div>

        <div class="flex gap-2 pb-1">
          <RouterLink
            to="/bookshelf"
            class="flex h-9 items-center gap-1.5 rounded-xl border border-line bg-elevated px-3 text-caption text-ink-2 transition hover:border-line-strong hover:text-ink"
          >
            <BookMarked class="h-3.5 w-3.5" />
            书架
          </RouterLink>
          <RouterLink
            to="/history"
            class="flex h-9 items-center gap-1.5 rounded-xl border border-line bg-elevated px-3 text-caption text-ink-2 transition hover:border-line-strong hover:text-ink"
          >
            <History class="h-3.5 w-3.5" />
            历史
          </RouterLink>
        </div>
      </div>
    </div>

    <!-- Form -->
    <div class="panel p-5 sm:p-7">
      <div v-if="loading" class="space-y-4">
        <div v-for="i in 4" :key="i" class="space-y-2">
          <UiSkeleton class-name="h-3 w-16 rounded" />
          <UiSkeleton class-name="h-10 w-full rounded-xl" />
        </div>
      </div>

      <form v-else class="space-y-5" @submit.prevent="save">
        <div class="flex items-center justify-between border-b border-line pb-4">
          <div>
            <h2 class="text-body font-semibold text-ink">基本资料</h2>
            <p class="mt-0.5 text-caption text-ink-3">这些信息会显示在你的评论与书架中</p>
          </div>
          <Pencil class="h-4 w-4 text-ink-3" />
        </div>

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label class="block">
            <span class="mb-1.5 block text-caption font-medium text-ink-2">用户名</span>
            <input
              readonly
              disabled
              :value="profile?.info.username || auth.user?.username || ''"
              class="h-10 w-full cursor-not-allowed rounded-xl border border-line bg-elevated px-3 text-caption text-ink-3"
            />
            <span class="mt-1 block text-micro text-ink-3">用户名用于登录，不可修改</span>
          </label>

          <label class="block">
            <span class="mb-1.5 block text-caption font-medium text-ink-2">昵称</span>
            <input
              v-model="nickname"
              placeholder="输入昵称"
              class="h-10 w-full rounded-xl border border-line bg-elevated px-3 text-caption text-ink transition placeholder:text-ink-3 focus:border-accent/60"
            />
          </label>

          <label class="block">
            <span class="mb-1.5 block text-caption font-medium text-ink-2">性别</span>
            <select
              v-model.number="gender"
              class="h-10 w-full cursor-pointer rounded-xl border border-line bg-elevated px-3 text-caption text-ink transition focus:border-accent/60"
            >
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
            <span class="mb-1.5 block text-caption font-medium text-ink-2">血型</span>
            <select
              v-model="blood"
              class="h-10 w-full cursor-pointer rounded-xl border border-line bg-elevated px-3 text-caption text-ink transition focus:border-accent/60"
            >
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

        <div class="space-y-2.5 border-t border-line pt-4">
          <span class="block text-caption font-medium text-ink-2">头像</span>
          <div class="flex items-center gap-3">
            <div class="h-16 w-16 overflow-hidden rounded-full border border-line">
              <UiAvatar :src="displayAvatar" :name="nickname" class-name="h-full w-full" />
            </div>
            <button
              type="button"
              class="flex h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-caption text-ink-2 transition hover:border-line-strong hover:text-ink"
              @click="showAvatarInput = !showAvatarInput"
            >
              <Link2 class="h-3.5 w-3.5" />
              {{ showAvatarInput ? '收起' : '更换头像链接' }}
            </button>
          </div>

          <input
            v-if="showAvatarInput"
            v-model="avatar"
            placeholder="https://… 头像图片地址"
            class="h-10 w-full rounded-xl border border-line bg-elevated px-3 text-caption text-ink transition placeholder:text-ink-3 focus:border-accent/60"
          />

          <p class="text-micro leading-relaxed text-ink-3">
            支持 jpg / png，大小不超过 500KB。头像 30 天内仅可修改一次。
          </p>
        </div>

        <p
          v-if="status !== 'idle'"
          :class="
            cn(
              'flex items-center gap-1.5 rounded-lg px-3 py-2 text-caption',
              status === 'success' ? 'bg-complete/10 text-complete' : 'bg-danger/10 text-danger'
            )
          "
        >
          <CheckCircle2 v-if="status === 'success'" class="h-3.5 w-3.5" />
          <AlertCircle v-else class="h-3.5 w-3.5" />
          {{ message }}
        </p>

        <div class="flex justify-end border-t border-line pt-4">
          <button
            type="submit"
            :disabled="saving"
            class="flex h-10 items-center gap-1.5 rounded-xl bg-accent px-5 text-caption font-semibold text-on-accent transition hover:bg-accent-hi disabled:opacity-50"
          >
            <Save class="h-3.5 w-3.5" />
            {{ saving ? '保存中…' : '保存修改' }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>
