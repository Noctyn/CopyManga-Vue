<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import {
  MessageSquare,
  Flame,
  Clock,
  RefreshCw,
  Send,
  ThumbsUp,
  Reply,
  X,
  LogIn,
  AlertCircle
} from 'lucide-vue-next';
import { fetchComicComments, postComicComment } from '@/services/api';
import type { CommentItem } from '@/services/types';
import { useAuthStore } from '@/stores/auth';
import { useUiStore } from '@/stores/ui';
import UiAvatar from '@/components/ui/UiAvatar.vue';
import UiSkeleton from '@/components/ui/UiSkeleton.vue';
import UiEmptyState from '@/components/ui/UiEmptyState.vue';
import UiButton from '@/components/ui/UiButton.vue';
import SegmentedControl from '@/components/ui/SegmentedControl.vue';
import { cn } from '@/lib/utils';

const props = defineProps<{
  comicId: string;
  comicName?: string;
}>();

const auth = useAuthStore();
const ui = useUiStore();

const DEFAULT_AVATAR = 'https://s3.mangafunb.fun/user/cover/copymanga.png';

const comments = ref<CommentItem[]>([]);
const total = ref(0);
const ordering = ref<'-datetime_created' | '-count'>('-datetime_created');
const loading = ref(true);
const loadingMore = ref(false);
const error = ref<string | null>(null);
const text = ref('');
const replyTarget = ref<CommentItem | null>(null);
const submitting = ref(false);
const notice = ref<{ type: 'success' | 'error'; text: string } | null>(null);
const liked = ref<Record<number, boolean>>({});
const inputRef = ref<HTMLTextAreaElement | null>(null);

const orderingOptions = computed(() => [
  { label: '最新', value: '-datetime_created', icon: Clock },
  { label: '最热', value: '-count', icon: Flame }
]);

async function load(order = ordering.value, initial = true) {
  if (!props.comicId) return;
  if (initial) loading.value = true;
  error.value = null;
  try {
    const res = await fetchComicComments(props.comicId, 0, 20, order);
    comments.value = res.list || [];
    total.value = res.total || 0;
  } catch (err: unknown) {
    error.value = err instanceof Error ? err.message : '加载评论失败';
  } finally {
    if (initial) loading.value = false;
  }
}

onMounted(() => {
  void load(ordering.value, true);
});

watch(
  () => [props.comicId, ordering.value] as const,
  () => {
    void load(ordering.value, true);
  }
);

async function loadMore() {
  if (loadingMore.value || comments.value.length >= total.value) return;
  loadingMore.value = true;
  try {
    const res = await fetchComicComments(props.comicId, comments.value.length, 20, ordering.value);
    if (res.list?.length) comments.value = [...comments.value, ...res.list];
  } catch {
    // Non-critical pagination failure
  } finally {
    loadingMore.value = false;
  }
}

function toggleLike(id: number) {
  const wasLiked = Boolean(liked.value[id]);
  liked.value = { ...liked.value, [id]: !wasLiked };
  comments.value = comments.value.map((c) =>
    c.id === id ? { ...c, count: wasLiked ? Math.max(0, c.count - 1) : c.count + 1 } : c
  );
}

function replyTo(item: CommentItem) {
  replyTarget.value = item;
  inputRef.value?.focus();
  inputRef.value?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function setOrdering(value: string) {
  ordering.value = value === '-count' ? '-count' : '-datetime_created';
}

async function submit() {
  const value = text.value.trim();
  if (!value || submitting.value) return;
  if (!auth.isAuthenticated) {
    ui.loginModalOpen = true;
    return;
  }

  submitting.value = true;
  notice.value = null;
  try {
    const res = await postComicComment(props.comicId, value, replyTarget.value?.id);
    if (!res.success) {
      notice.value = { type: 'error', text: res.message || '发送失败，请稍后重试' };
      return;
    }

    const optimistic: CommentItem = {
      id: Date.now(),
      create_at: new Date().toISOString().replace('T', ' ').slice(0, 19),
      user_id: auth.user?.user_id || 'me',
      user_name: auth.user?.nickname || auth.user?.username || '我',
      user_avatar: auth.user?.avatar || DEFAULT_AVATAR,
      comment: value,
      count: 0,
      parent_id: replyTarget.value?.id || null,
      parent_user_id: replyTarget.value?.user_id || null,
      parent_user_name: replyTarget.value?.user_name || null
    };
    comments.value = [optimistic, ...comments.value];
    total.value += 1;
    text.value = '';
    replyTarget.value = null;
    notice.value = { type: 'success', text: '评论已发表' };
    window.setTimeout(() => {
      notice.value = null;
    }, 3500);
  } catch {
    notice.value = { type: 'error', text: '发送失败，请稍后重试' };
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <section class="space-y-6" aria-label="漫友讨论">
    <!-- Section head -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2.5">
        <MessageSquare class="h-4.5 w-4.5 text-accent" />
        <h2 class="text-base font-bold text-ink">漫友讨论</h2>
        <span class="rounded-full bg-elevated px-2.5 py-0.5 text-xs font-semibold tabular-nums text-ink-3">
          {{ total.toLocaleString() }}
        </span>
      </div>

      <div class="flex items-center gap-2">
        <SegmentedControl
          :model-value="ordering"
          :options="orderingOptions"
          size="sm"
          aria-label="评论排序"
          @update:model-value="setOrdering"
        />
        <button
          type="button"
          :disabled="loading"
          aria-label="刷新评论"
          class="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-ink-3 transition hover:text-accent disabled:opacity-40"
          @click="load(ordering, false)"
        >
          <RefreshCw :class="cn('h-3.5 w-3.5', loading && 'animate-spin')" />
        </button>
      </div>
    </div>

    <!-- Composer -->
    <div class="glass-panel space-y-3 p-4 sm:p-5">
      <div
        v-if="replyTarget"
        class="flex items-center justify-between gap-2 rounded-2xl bg-accent-soft px-3 py-2 text-xs text-accent"
      >
        <span class="flex min-w-0 items-center gap-1.5">
          <Reply class="h-3.5 w-3.5 shrink-0" />
          <span class="truncate">
            回复 @{{ replyTarget.user_name }}：{{ replyTarget.comment.slice(0, 30)
            }}{{ replyTarget.comment.length > 30 ? '…' : '' }}
          </span>
        </span>
        <button
          type="button"
          aria-label="取消回复"
          class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition hover:bg-accent/15"
          @click="replyTarget = null"
        >
          <X class="h-3 w-3" />
        </button>
      </div>

      <form class="space-y-3" @submit.prevent="submit">
        <div class="flex items-start gap-3">
          <UiAvatar
            :src="auth.user?.avatar"
            :name="auth.user?.nickname || auth.user?.username"
            class-name="mt-1 h-9 w-9 shrink-0 ring-2 ring-accent/25"
          />
          <textarea
            ref="inputRef"
            v-model="text"
            maxlength="500"
            rows="3"
            placeholder="发表你的漫评… （Ctrl / ⌘ + Enter 发送）"
            class="input-base min-h-[5.5rem] resize-y rounded-2xl text-sm leading-relaxed"
            @keydown.ctrl.enter.prevent="submit"
            @keydown.meta.enter.prevent="submit"
          />
        </div>

        <p
          v-if="notice"
          :class="
            cn(
              'flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium',
              notice.type === 'success' ? 'bg-complete/10 text-complete' : 'bg-danger/10 text-danger'
            )
          "
        >
          <AlertCircle class="h-3.5 w-3.5" />
          {{ notice.text }}
        </p>

        <div class="flex items-center justify-between">
          <span class="text-xs tabular-nums text-ink-3">{{ text.length }} / 500</span>
          <UiButton
            v-if="auth.isAuthenticated"
            type="submit"
            variant="primary"
            size="sm"
            :loading="submitting"
            :disabled="!text.trim()"
          >
            <Send v-if="!submitting" class="h-3.5 w-3.5" />
            {{ replyTarget ? '发送回复' : '发表' }}
          </UiButton>
          <UiButton
            v-else
            type="button"
            variant="soft"
            size="sm"
            class="text-accent"
            @click="ui.loginModalOpen = true"
          >
            <LogIn class="h-3.5 w-3.5" />
            登录后发表
          </UiButton>
        </div>
      </form>
    </div>

    <!-- Social feed -->
    <div>
      <template v-if="loading">
        <div class="divide-y divide-line/60">
          <div v-for="i in 3" :key="i" class="flex gap-3.5 py-5">
            <UiSkeleton class-name="h-9 w-9 shrink-0 rounded-full" />
            <div class="flex-1 space-y-2.5">
              <UiSkeleton class-name="h-3 w-32 rounded" />
              <UiSkeleton class-name="h-3.5 w-full rounded" />
              <UiSkeleton class-name="h-3.5 w-2/3 rounded" />
            </div>
          </div>
        </div>
      </template>

      <UiEmptyState
        v-else-if="error"
        title="评论加载失败"
        :description="error"
        class-name="py-12"
      >
        <template #icon><AlertCircle class="h-5 w-5" /></template>
        <template #action>
          <UiButton variant="soft" size="sm" @click="load(ordering, true)">重试</UiButton>
        </template>
      </UiEmptyState>

      <UiEmptyState
        v-else-if="comments.length === 0"
        title="还没有评论"
        description="来抢第一张沙发吧"
        class-name="py-12"
      >
        <template #icon><MessageSquare class="h-5 w-5" /></template>
      </UiEmptyState>

      <div v-else class="divide-y divide-line/60">
        <article v-for="item in comments" :key="item.id" class="group flex gap-3.5 py-5 first:pt-1">
          <UiAvatar
            :src="item.user_avatar"
            :name="item.user_name"
            class-name="h-9 w-9 shrink-0 ring-1 ring-line"
          />
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span class="text-xs font-bold text-ink">{{ item.user_name || '漫友' }}</span>
              <span
                v-if="item.parent_user_name"
                class="rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-medium text-accent"
              >
                回复 @{{ item.parent_user_name }}
              </span>
              <span class="text-[11px] text-ink-3">{{ item.create_at }}</span>
            </div>

            <p class="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">
              {{ item.comment }}
            </p>

            <div class="mt-2.5 flex items-center gap-4">
              <button
                type="button"
                :aria-pressed="Boolean(liked[item.id])"
                :class="
                  cn(
                    'flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs transition',
                    liked[item.id]
                      ? 'bg-accent-soft font-semibold text-accent'
                      : 'text-ink-3 hover:bg-elevated hover:text-ink'
                  )
                "
                @click="toggleLike(item.id)"
              >
                <ThumbsUp :class="cn('h-3.5 w-3.5', liked[item.id] && 'fill-current')" />
                {{ item.count || 0 }}
              </button>
              <button
                type="button"
                aria-label="回复该评论"
                class="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs text-ink-3 transition hover:bg-elevated hover:text-accent"
                @click="replyTo(item)"
              >
                <Reply class="h-3.5 w-3.5" />
                回复
              </button>
            </div>
          </div>
        </article>
      </div>
    </div>

    <div v-if="!loading && !error && comments.length > 0" class="pt-2 text-center">
      <UiButton
        v-if="comments.length < total"
        variant="soft"
        :loading="loadingMore"
        @click="loadMore"
      >
        {{ loadingMore ? '加载中…' : `加载更多（${comments.length}/${total}）` }}
      </UiButton>
      <p v-else class="text-xs text-ink-3">已显示全部 {{ total }} 条评论</p>
    </div>
  </section>
</template>
