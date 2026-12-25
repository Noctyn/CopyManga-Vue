<script setup lang="ts">
import { ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  KeyRound,
  Lock,
  User,
  RefreshCw,
  AlertCircle,
  LogIn,
  ArrowRight,
  CheckCircle2
} from 'lucide-vue-next';
import { useAuthStore } from '@/stores/auth';
import { fetchMemberInfo, loginWithCredentials } from '@/services/api';
import UiModal from '@/components/ui/UiModal.vue';
import UiAvatar from '@/components/ui/UiAvatar.vue';
import UiButton from '@/components/ui/UiButton.vue';
import { cn } from '@/lib/utils';

const props = defineProps<{
  open: boolean;
}>();

const emit = defineEmits<{
  close: [];
}>();

const router = useRouter();
const auth = useAuthStore();

const tab = ref<'token' | 'password'>('token');
const inputToken = ref(auth.token);
const username = ref('');
const password = ref('');
const status = ref<'idle' | 'loading' | 'success' | 'error'>('idle');
const message = ref('');

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      inputToken.value = auth.token;
      status.value = 'idle';
      message.value = '';
    }
  }
);

function switchTab(next: 'token' | 'password') {
  tab.value = next;
  status.value = 'idle';
  message.value = '';
}

async function handleTokenLogin() {
  const trimmed = inputToken.value.trim();
  if (!trimmed) {
    status.value = 'error';
    message.value = '请粘贴有效的 Token 凭证';
    return;
  }
  status.value = 'loading';
  message.value = '';
  try {
    const info = await fetchMemberInfo(trimmed);
    auth.setToken(trimmed);
    auth.setUser(info);
    status.value = 'success';
    message.value = `欢迎回来，${info.nickname || info.username}`;
    window.setTimeout(() => emit('close'), 650);
  } catch (err: unknown) {
    status.value = 'error';
    message.value = err instanceof Error ? err.message : '验证失败，请检查 Token 是否有效';
  }
}

async function handlePasswordLogin() {
  if (!username.value.trim() || !password.value) {
    status.value = 'error';
    message.value = '请输入用户名和密码';
    return;
  }
  status.value = 'loading';
  message.value = '';
  try {
    const res = await loginWithCredentials(username.value.trim(), password.value);
    auth.setToken(res.token);
    status.value = 'success';
    message.value = '登录成功';
    window.setTimeout(() => emit('close'), 650);
  } catch (err: unknown) {
    status.value = 'error';
    message.value = err instanceof Error ? err.message : '登录失败，请检查账号密码';
  }
}
</script>

<template>
  <UiModal :open="open" panel-class="max-w-md p-6" aria-label="登录 CopyManga" @close="emit('close')">
    <div class="flex items-center gap-3 pr-10">
      <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent">
        <LogIn class="h-5 w-5" />
      </div>
      <div>
        <h2 class="text-lg font-bold tracking-tight text-ink">
          {{ auth.user ? '账号与凭证' : '登录 CopyManga' }}
        </h2>
        <p class="mt-0.5 text-xs text-ink-3">同步书架、阅读进度与社区互动</p>
      </div>
    </div>

    <div
      v-if="auth.user"
      class="mt-5 flex items-center justify-between gap-3 rounded-2xl border border-accent/20 bg-accent-soft p-3.5"
    >
      <div class="flex min-w-0 items-center gap-3">
        <UiAvatar
          :src="auth.user.avatar"
          :name="auth.user.nickname || auth.user.username"
          class-name="h-10 w-10 ring-2 ring-accent/25"
        />
        <div class="min-w-0">
          <p class="truncate text-sm font-semibold text-ink">
            {{ auth.user.nickname || auth.user.username }}
          </p>
          <p class="truncate text-[11px] text-ink-3">UID {{ auth.user.user_id }}</p>
        </div>
      </div>
      <UiButton
        variant="primary"
        size="sm"
        @click="emit('close'); router.push('/person')"
      >
        个人中心
        <ArrowRight class="h-3 w-3" />
      </UiButton>
    </div>

    <div class="mt-5 grid grid-cols-2 gap-1 rounded-full border border-line bg-elevated p-1">
      <button
        type="button"
        :class="
          cn(
            'flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-semibold transition',
            tab === 'token' ? 'bg-accent text-on-accent shadow-glow-sm' : 'text-ink-2 hover:text-ink'
          )
        "
        @click="switchTab('token')"
      >
        <KeyRound class="h-3.5 w-3.5" />
        Token 极速登录
      </button>
      <button
        type="button"
        :class="
          cn(
            'flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-semibold transition',
            tab === 'password' ? 'bg-accent text-on-accent shadow-glow-sm' : 'text-ink-2 hover:text-ink'
          )
        "
        @click="switchTab('password')"
      >
        <Lock class="h-3.5 w-3.5" />
        账号密码
      </button>
    </div>

    <div v-if="tab === 'token'" class="mt-4 space-y-3.5">
      <label class="block">
        <span class="mb-1.5 block text-xs font-medium text-ink-2">Authorization Token</span>
        <textarea
          v-model="inputToken"
          rows="3"
          placeholder="粘贴官网 Cookie 或请求头中的 token 值"
          class="input-base resize-none font-mono text-xs leading-relaxed"
        />
      </label>

      <div class="flex items-center justify-between text-xs">
        <button
          type="button"
          class="flex items-center gap-1 text-ink-3 transition hover:text-accent"
          @click="inputToken = ''; status = 'idle'; message = ''"
        >
          <RefreshCw class="h-3 w-3" />
          清空内容
        </button>
        <button
          v-if="auth.user"
          type="button"
          class="text-danger/85 transition hover:text-danger"
          @click="auth.logout(); inputToken = ''; status = 'idle'; message = '已退出登录'"
        >
          退出当前账号
        </button>
      </div>

      <UiButton
        variant="primary"
        size="lg"
        class="w-full"
        :loading="status === 'loading'"
        @click="handleTokenLogin"
      >
        {{ status === 'loading' ? '正在验证…' : '保存并登录' }}
      </UiButton>
    </div>

    <form v-else class="mt-4 space-y-3.5" @submit.prevent="handlePasswordLogin">
      <label class="block">
        <span class="mb-1.5 block text-xs font-medium text-ink-2">用户名</span>
        <div class="relative">
          <User class="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" />
          <input
            v-model="username"
            placeholder="CopyManga 账号"
            autocomplete="username"
            class="input-base pl-10"
          />
        </div>
      </label>

      <label class="block">
        <span class="mb-1.5 block text-xs font-medium text-ink-2">密码</span>
        <div class="relative">
          <Lock class="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" />
          <input
            v-model="password"
            type="password"
            placeholder="账号密码"
            autocomplete="current-password"
            class="input-base pl-10"
          />
        </div>
      </label>

      <div class="flex items-start gap-2 rounded-2xl bg-hot/10 p-3 text-xs leading-relaxed text-hot">
        <AlertCircle class="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>若服务端提示限制，请改用 Token 极速登录，无需验证码。</span>
      </div>

      <UiButton
        type="submit"
        variant="primary"
        size="lg"
        class="w-full"
        :loading="status === 'loading'"
      >
        {{ status === 'loading' ? '登录中…' : '登录' }}
      </UiButton>
    </form>

    <p
      v-if="status === 'error'"
      class="mt-3.5 flex items-start gap-2 rounded-2xl bg-danger/10 px-3.5 py-2.5 text-xs leading-relaxed text-danger"
    >
      <AlertCircle class="mt-0.5 h-3.5 w-3.5 shrink-0" />
      {{ message }}
    </p>
    <p
      v-if="status === 'success'"
      class="mt-3.5 flex items-center gap-2 rounded-2xl bg-complete/10 px-3.5 py-2.5 text-xs text-complete"
    >
      <CheckCircle2 class="h-3.5 w-3.5 shrink-0" />
      {{ message }}
    </p>
  </UiModal>
</template>
