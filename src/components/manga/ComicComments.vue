<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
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
  <section class="panel overflow-hidden">
    <div
      class="flex flex-col gap-3 border-b border-line p-5 sm:flex-row sm:items-center sm:justify-between"
    >
      <div>
        <h2 class="flex items-center gap-2 text-body font-semibold text-ink">
          <MessageSquare class="h-4 w-4 text-accent" />
          <span>漫友讨论</span>
          <span
            class="rounded bg-elevated px-1.5 py-0.5 text-micro font-medium tabular-nums text-ink-3"
          >
            {{ total.toLocaleString() }}
          </span>
        </h2>
        <p class="mt-1 text-caption text-ink-3">聊聊《{{ comicName || '本漫画' }}》的剧情与感想</p>
      </div>

      <div class="flex items-center gap-2">
        <div class="flex rounded-lg border border-line bg-elevated p-0.5">
          <button
            type="button"
            :class="
              cn(
                'flex items-center gap-1 rounded-md px-2.5 py-1.5 text-caption transition',
                ordering === '-datetime_created'
                  ? 'bg-surface font-medium text-accent'
                  : 'text-ink-3 hover:text-ink-2'
              )
            "
            @click="ordering = '-datetime_created'"
          >
            <Clock class="h-3 w-3" />
            最新
          </button>
          <button
            type="button"
            :class="
              cn(
                'flex items-center gap-1 rounded-md px-2.5 py-1.5 text-caption transition',
                ordering === '-count'
                  ? 'bg-surface font-medium text-accent'
                  : 'text-ink-3 hover:text-ink-2'
              )
            "
            @click="ordering = '-count'"
          >
            <Flame class="h-3 w-3" />
            最热
          </button>
        </div>

        <button
          type="button"
          :disabled="loading"
          aria-label="刷新评论"
          class="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-ink-3 transition hover:text-ink disabled:opacity-40 touch-44"
          @click="load(ordering, false)"
        >
          <RefreshCw :class="cn('h-3.5 w-3.5', loading && 'animate-spin')" />
        </button>
      </div>
    </div>

    <div class="p-5">
      <!-- Composer -->
      <div class="rounded-xl border border-line bg-elevated/60 p-3.5">
        <div
          v-if="replyTarget"
          class="mb-2.5 flex items-center justify-between gap-2 rounded-lg bg-accent-soft px-2.5 py-1.5 text-caption text-accent"
        >
          <span class="flex min-w-0 items-center gap-1.5">
            <Reply class="h-3 w-3 shrink-0" />
            <span class="truncate">
              回复 @{{ replyTarget.user_name }}：{{ replyTarget.comment.slice(0, 30)
              }}{{ replyTarget.comment.length > 30 ? '…' : '' }}
            </span>
          </span>
          <button
            type="button"
            aria-label="取消回复"
            class="shrink-0 rounded p-0.5 transition hover:bg-accent/15"
            @click="replyTarget = null"
          >
            <X class="h-3 w-3" />
          </button>
        </div>

        <form class="space-y-2.5" @submit.prevent="submit">
          <div class="flex items-start gap-2.5">
            <UiAvatar
              :src="auth.user?.avatar"
              :name="auth.user?.nickname || auth.user?.username"
              class-name="mt-0.5 h-8 w-8"
            />
            <textarea
              ref="inputRef"
              v-model="text"
              maxlength="500"
              rows="3"
              placeholder="发表你的漫评… （Ctrl + Enter 发送）"
              class="w-full resize-none rounded-lg border border-line bg-surface px-3 py-2.5 text-caption leading-relaxed text-ink transition placeholder:text-ink-3 focus:border-accent/60 custom-scroll"
              @keydown.ctrl.enter.prevent="submit"
              @keydown.meta.enter.prevent="submit"
            />
          </div>

          <p
            v-if="notice"
            :class="
              cn(
                'flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-caption',
                notice.type === 'success'
                  ? 'bg-complete/10 text-complete'
                  : 'bg-danger/10 text-danger'
              )
            "
          >
            <AlertCircle class="h-3 w-3" />
            {{ notice.text }}
          </p>

          <div class="flex items-center justify-between">
            <span class="text-micro tabular-nums text-ink-3">{{ text.length }} / 500</span>
            <button
              v-if="auth.isAuthenticated"
              type="submit"
              :disabled="!text.trim() || submitting"
              class="flex h-8 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-caption font-semibold text-on-accent transition hover:bg-accent-hi disabled:opacity-40"
            >
              <Send class="h-3 w-3" />
              {{ submitting ? '发送中…' : replyTarget ? '发送回复' : '发表' }}
            </button>
            <button
              v-else
              type="button"
              class="flex h-8 items-center gap-1.5 rounded-lg border border-accent/30 bg-accent-soft px-3 text-caption font-medium text-accent"
              @click="ui.loginModalOpen = true"
            >
              <LogIn class="h-3 w-3" />
              登录后发表
            </button>
          </div>
        </form>
      </div>

      <!-- Feed -->
      <div class="mt-4 space-y-2.5">
        <template v-if="loading">
          <div v-for="i in 3" :key="i" class="flex gap-3 rounded-xl border border-line p-3.5">
            <UiSkeleton class-name="h-8 w-8 shrink-0 rounded-full" />
            <div class="flex-1 space-y-2">
              <UiSkeleton class-name="h-3 w-28 rounded" />
              <UiSkeleton class-name="h-3 w-full rounded" />
              <UiSkeleton class-name="h-3 w-2/3 rounded" />
            </div>
          </div>
        </template>

        <UiEmptyState
          v-else-if="error"
          title="评论加载失败"
          :description="error"
          class-name="py-10"
        >
          <template #icon><AlertCircle class="h-5 w-5" /></template>
          <template #action>
            <button
              type="button"
              class="rounded-lg bg-elevated px-3 py-1.5 text-caption text-ink-2"
              @click="load(ordering, true)"
            >
              重试
            </button>
          </template>
        </UiEmptyState>

        <UiEmptyState
          v-else-if="comments.length === 0"
          title="还没有评论"
          description="来抢第一张沙发吧"
          class-name="py-10"
        >
          <template #icon><MessageSquare class="h-5 w-5" /></template>
        </UiEmptyState>

        <article
          v-for="item in comments"
          v-else
          :key="item.id"
          class="rounded-xl border border-line bg-elevated/40 p-3.5 transition hover:border-line-strong"
        >
          <header class="flex items-center justify-between gap-3">
            <div class="flex min-w-0 items-center gap-2.5">
              <UiAvatar
                :src="item.user_avatar"
                :name="item.user_name"
                class-name="h-7 w-7"
              />
              <span class="truncate text-caption font-semibold text-ink">
                {{ item.user_name || '漫友' }}
              </span>
              <span
                v-if="item.parent_user_name"
                class="shrink-0 rounded bg-accent-soft px-1.5 py-0.5 text-micro text-accent"
              >
                回复 @{{ item.parent_user_name }}
              </span>
              <span class="shrink-0 text-micro text-ink-3">{{ item.create_at }}</span>
            </div>

            <div class="flex shrink-0 items-center gap-1">
              <button
                type="button"
                :class="
                  cn(
                    'flex items-center gap-1 rounded-md px-2 py-1 text-micro transition',
                    liked[item.id]
                      ? 'bg-accent-soft text-accent'
                      : 'text-ink-3 hover:bg-hover hover:text-ink-2'
                  )
                "
                @click="toggleLike(item.id)"
              >
                <ThumbsUp :class="cn('h-3 w-3', liked[item.id] && 'fill-current')" />
                {{ item.count || 0 }}
              </button>
              <button
                type="button"
                aria-label="回复"
                class="rounded-md p-1 text-ink-3 transition hover:bg-hover hover:text-accent"
                @click="replyTo(item)"
              >
                <Reply class="h-3 w-3" />
              </button>
            </div>
          </header>

          <p class="mt-2 whitespace-pre-wrap break-words pl-9.5 text-caption leading-relaxed text-ink-2">
            {{ item.comment }}
          </p>
        </article>
      </div>

      <div v-if="!loading && !error && comments.length > 0" class="pt-4 text-center">
        <button
          v-if="comments.length < total"
          type="button"
          :disabled="loadingMore"
          class="rounded-lg border border-line px-4 py-2 text-caption text-ink-2 transition hover:border-line-strong hover:text-ink disabled:opacity-50"
          @click="loadMore"
        >
          {{ loadingMore ? '加载中…' : `加载更多（${comments.length}/${total}）` }}
        </button>
        <p v-else class="text-micro text-ink-3">已显示全部 {{ total }} 条评论</p>
      </div>
    </div>
  </section>
</template>
