<script setup lang="ts">
import { ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  KeyRound,
  Lock,
  User,
  X,
  RefreshCw,
  AlertCircle,
  LogIn,
  ArrowRight,
  Loader2,
  CheckCircle2
} from 'lucide-vue-next';
import { useAuthStore } from '@/stores/auth';
import { fetchMemberInfo, loginWithCredentials } from '@/services/api';
import UiModal from '@/components/ui/UiModal.vue';
import UiAvatar from '@/components/ui/UiAvatar.vue';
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
  <UiModal :open="open" hide-close panel-class="max-w-[26rem]" aria-label="登录 CopyManga" @close="emit('close')">
    <div class="relative px-6 pb-6 pt-6">
      <button
        type="button"
        aria-label="关闭"
        class="absolute right-3 top-3 z-10 rounded-lg p-1.5 text-ink-3 transition hover:bg-elevated hover:text-ink"
        @click="emit('close')"
      >
        <X class="h-4 w-4" />
      </button>

      <div class="flex items-center gap-2.5 pr-7">
        <LogIn class="h-4.5 w-4.5 shrink-0 text-accent" />
        <div>
          <h2 class="text-lead font-semibold tracking-tight text-ink">
            {{ auth.user ? '账号与凭证' : '登录 CopyManga' }}
          </h2>
          <p class="text-caption text-ink-3">同步书架、阅读进度与评论</p>
        </div>
      </div>

      <div
        v-if="auth.user"
        class="mt-5 flex items-center justify-between gap-3 rounded-xl border border-accent/25 bg-accent-soft p-3"
      >
        <div class="flex min-w-0 items-center gap-2.5">
          <UiAvatar
            :src="auth.user.avatar"
            :name="auth.user.nickname || auth.user.username"
            class-name="h-9 w-9 ring-2 ring-accent/25"
          />
          <div class="min-w-0">
            <p class="truncate text-caption font-semibold text-ink">
              {{ auth.user.nickname || auth.user.username }}
            </p>
            <p class="truncate text-micro text-ink-3">UID {{ auth.user.user_id }}</p>
          </div>
        </div>
        <button
          type="button"
          class="flex shrink-0 items-center gap-1 rounded-lg bg-accent px-2.5 py-1.5 text-caption font-semibold text-on-accent transition hover:bg-accent-hi"
          @click="
            emit('close');
            router.push('/person');
          "
        >
          个人中心
          <ArrowRight class="h-3 w-3" />
        </button>
      </div>

      <div class="mt-5 flex rounded-xl border border-line bg-elevated p-1">
        <button
          type="button"
          :class="
            cn(
              'flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-caption font-medium transition',
              tab === 'token' ? 'border border-line bg-surface text-ink' : 'text-ink-3 hover:text-ink-2'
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
              'flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-caption font-medium transition',
              tab === 'password'
                ? 'border border-line bg-surface text-ink'
                : 'text-ink-3 hover:text-ink-2'
            )
          "
          @click="switchTab('password')"
        >
          <Lock class="h-3.5 w-3.5" />
          账号密码
        </button>
      </div>

      <div v-if="tab === 'token'" class="mt-4 space-y-3">
        <label class="block">
          <span class="mb-1.5 block text-caption font-medium text-ink-2">Authorization Token</span>
          <textarea
            v-model="inputToken"
            rows="3"
            placeholder="粘贴官网 Cookie 或请求头中的 token 值"
            class="w-full resize-none rounded-xl border border-line bg-elevated px-3 py-2.5 font-mono text-caption leading-relaxed text-ink transition placeholder:font-sans placeholder:text-ink-3 focus:border-accent/60"
          />
        </label>

        <div class="flex items-center justify-between text-caption">
          <button
            type="button"
            class="flex items-center gap-1 text-ink-3 transition hover:text-accent"
            @click="
              inputToken = '';
              status = 'idle';
              message = '';
            "
          >
            <RefreshCw class="h-3 w-3" />
            清空
          </button>
          <button
            v-if="auth.user"
            type="button"
            class="text-danger/85 transition hover:text-danger"
            @click="
              auth.logout();
              inputToken = '';
              status = 'idle';
              message = '已退出登录';
            "
          >
            退出当前账号
          </button>
        </div>

        <button
          type="button"
          :disabled="status === 'loading'"
          class="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-accent text-small font-semibold text-on-accent transition hover:bg-accent-hi disabled:opacity-50"
          @click="handleTokenLogin"
        >
          <Loader2 v-if="status === 'loading'" class="h-4 w-4 animate-spin" />
          <span>{{ status === 'loading' ? '正在验证…' : '保存并登录' }}</span>
        </button>
      </div>

      <form v-else class="mt-4 space-y-3" @submit.prevent="handlePasswordLogin">
        <label class="block">
          <span class="mb-1.5 block text-caption font-medium text-ink-2">用户名</span>
          <div class="relative">
            <User class="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-3" />
            <input
              v-model="username"
              placeholder="CopyManga 账号"
              autocomplete="username"
              class="h-10 w-full rounded-xl border border-line bg-elevated pl-9 pr-3 text-caption text-ink transition placeholder:text-ink-3 focus:border-accent/60"
            />
          </div>
        </label>

        <label class="block">
          <span class="mb-1.5 block text-caption font-medium text-ink-2">密码</span>
          <div class="relative">
            <Lock class="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-3" />
            <input
              v-model="password"
              type="password"
              placeholder="账号密码"
              autocomplete="current-password"
              class="h-10 w-full rounded-xl border border-line bg-elevated pl-9 pr-3 text-caption text-ink transition placeholder:text-ink-3 focus:border-accent/60"
            />
          </div>
        </label>

        <div
          class="flex items-start gap-2 rounded-xl border border-hot/25 bg-hot/10 p-2.5 text-caption leading-relaxed text-hot"
        >
          <AlertCircle class="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>若服务端提示限制，请改用 Token 极速登录，无需验证码。</span>
        </div>

        <button
          type="submit"
          :disabled="status === 'loading'"
          class="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-accent text-small font-semibold text-on-accent transition hover:bg-accent-hi disabled:opacity-50"
        >
          <Loader2 v-if="status === 'loading'" class="h-4 w-4 animate-spin" />
          <span>{{ status === 'loading' ? '登录中…' : '登录' }}</span>
        </button>
      </form>

      <p
        v-if="status === 'error'"
        class="mt-3 flex items-start gap-1.5 rounded-lg border border-danger/25 bg-danger/10 px-3 py-2 text-caption leading-relaxed text-danger"
      >
        <AlertCircle class="mt-0.5 h-3.5 w-3.5 shrink-0" />
        {{ message }}
      </p>
      <p
        v-if="status === 'success'"
        class="mt-3 flex items-center gap-1.5 rounded-lg border border-complete/25 bg-complete/10 px-3 py-2 text-caption text-complete"
      >
        <CheckCircle2 class="h-3.5 w-3.5" />
        {{ message }}
      </p>
    </div>
  </UiModal>
</template>
