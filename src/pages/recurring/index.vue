<script setup lang="ts">
import LedgerAd from '@/components/LedgerAd.vue'
import SessionNotice from '@/components/SessionNotice.vue'
import { ensureSession } from '@/services/auth'
import { ref, computed, watch } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { useProtectedPage, currentUser } from '@/services/auth'
import {
  currentBookName,
  rules,
  state,
  repository,
  refresh,
  toastError,
  canManageBook,
  checkRecurring,
  refreshWorkspace,
  schedulerStatus,
} from '@/services/ledger'
import { categoryOptions, parseMoney, money } from '@/core/ledger'
const { authenticated } = useProtectedPage()
const name = ref(''),
  amount = ref(''),
  note = ref(''),
  frequency = ref('monthly'),
  day = ref(1),
  category = ref('居家'),
  busy = ref(false)
const categories = computed(() => categoryOptions(state.value, 'expense'))
watch(
  categories,
  (items) => {
    if (!authenticated.value) return
    if (!items.includes(category.value)) category.value = items[0] || ''
  },
  { immediate: true },
)
const monthDays = Array.from({ length: 31 }, (_, i) => i + 1)
const weekdays = ['星期一', '星期二', '星期三', '星期四', '星期五', '星期六', '星期日']
const deleteTarget = ref<any>(null)
async function removeRule() {
  if (busy.value || !deleteTarget.value) return
  busy.value = true
  try {
    await repository.deleteRule(deleteTarget.value.id)
    deleteTarget.value = null
    uni.showToast({ title: '定期任务已删除', icon: 'none' })
  } catch (e) {
    toastError(e)
  } finally {
    busy.value = false
  }
}
onShow(async () => {
  if (!(await ensureSession())) return
  try {
    await refreshWorkspace()
    await refresh()
  } catch (e) {
    toastError(e)
  }
})
function changeFrequency(e: any) {
  frequency.value = Number(e.detail.value) === 0 ? 'monthly' : 'weekly'
  day.value = 1
}
async function save() {
  if (busy.value) return
  busy.value = true
  try {
    await repository.createRule({
      name: name.value,
      cents: parseMoney(amount.value),
      frequency: frequency.value,
      day: day.value,
      category: category.value,
      note: note.value,
    })
    name.value = ''
    amount.value = ''
    note.value = ''
    uni.showToast({ title: '定期项目已创建', icon: 'none' })
  } catch (e) {
    toastError(e)
  } finally {
    busy.value = false
  }
}
async function toggle(rule: any) {
  if (busy.value) return
  busy.value = true
  try {
    await repository.toggleRule(rule.id, !rule.active)
  } catch (e) {
    toastError(e)
  } finally {
    busy.value = false
  }
}
async function checkNow() {
  if (busy.value) return
  busy.value = true
  try {
    const r = await checkRecurring()
    uni.showToast({ title: '本次补记 ' + r.created + ' 笔', icon: 'none' })
  } catch (e) {
    toastError(e)
  } finally {
    busy.value = false
  }
}
function record(rule: any) {
  uni.navigateTo({ url: '/pages/entry/index?ruleId=' + rule.id })
}
</script>
<template>
  <SessionNotice />
  <view v-if="authenticated" class="page">
    <view class="title">定期记账</view>
    <view class="badge">{{ currentBookName }}</view>
    <view class="muted small notice">
      {{
        schedulerStatus
          ? '后台最近检查：' +
            new Date(schedulerStatus.lastRun).toLocaleString() +
            (schedulerStatus.healthy ? '' : ' · 部分项目失败，请检查')
          : '暂无后台执行记录'
      }}
    </view>
    <button class="secondary book" :disabled="busy" @tap="checkNow">立即校验到期项目</button>
    <view v-for="rule in rules" :key="rule.id" class="card">
      <view class="row">
        <text class="section heading">{{ rule.name }}</text>
        <text class="badge">{{ rule.active ? '已启用' : '已暂停' }}</text>
      </view>
      <view>¥ {{ money(rule.cents) }} · {{ rule.category }}</view>
      <view class="muted">
        {{
          rule.frequency === 'monthly'
            ? '每月 ' + rule.day + ' 日'
            : '每周' + ['一', '二', '三', '四', '五', '六', '日'][rule.day - 1]
        }}
        · 下次 {{ rule.nextDate }}
      </view>
      <button v-if="rule.active" class="secondary book" @tap="record(rule)">手动记本期</button>
      <button
        v-if="rule.creator === currentUser?.accountId || canManageBook"
        class="text-btn book"
        :disabled="busy"
        @tap="toggle(rule)"
      >
        {{ rule.active ? '暂停自动记账' : '恢复自动记账' }}
      </button>
      <button
        v-if="rule.creator === currentUser?.accountId || canManageBook"
        class="text-btn delete-rule book"
        :disabled="busy"
        @tap="deleteTarget = rule"
      >
        删除定期任务
      </button>
    </view>
    <view v-if="deleteTarget" class="card delete-confirm">
      <view class="section heading">删除“{{ deleteTarget.name }}”？</view>
      <view class="muted">删除后不再自动记账，已经生成的账单会保留。此操作不能撤销。</view>
      <view class="row book">
        <button class="secondary" :disabled="busy" @tap="deleteTarget = null">取消</button>
        <button class="danger confirm-delete" :disabled="busy" :loading="busy" @tap="removeRule">
          确认删除
        </button>
      </view>
    </view>
    <view class="card">
      <view class="section heading">新增定期项目</view>
      <input
        v-model="name"
        class="input book"
        maxlength="24"
        placeholder="项目名称"
      />
      <input v-model="amount" type="digit" class="input book" placeholder="每期金额（元）" />
      <picker :range="['每月', '每周']" @change="changeFrequency">
        <view class="input book">周期：{{ frequency === 'monthly' ? '每月' : '每周' }} ▾</view>
      </picker>
      <view v-if="frequency === 'monthly'" class="book">
        <view class="label">记账日期：每月 {{ day }} 日</view>
        <view class="date-grid">
          <button
            v-for="d in monthDays"
            :key="d"
            class="date-cell"
            :class="{ selected: day === d }"
            :disabled="busy"
            :aria-label="'每月' + d + '日'"
            @tap="day = d"
          >
            {{ d }}
          </button>
        </view>
      </view>
      <picker
        v-else
        :range="weekdays"
        :value="day - 1"
        @change="day = Number($event.detail.value) + 1"
      >
        <view class="input book">记账日期：每周{{ weekdays[day - 1].slice(2) }} ▾</view>
      </picker>
      <picker :range="categories" @change="category = categories[Number($event.detail.value)]">
        <view class="input book">分类：{{ category || '请先添加支出分类' }} ▾</view>
      </picker>
      <input v-model="note" class="input book" maxlength="100" placeholder="备注（选填）" />
      <button class="primary book" :loading="busy" :disabled="busy" @tap="save">
        创建定期项目
      </button>
    </view>
    <LedgerAd
      v-if="!deleteTarget"
      :placement="frequency === 'monthly' ? 'recurringMonthly' : 'recurringWeekly'"
    />
  </view>
</template>
<style scoped>
.heading {
  margin: 0 0 16rpx;
}
.book,
.notice {
  margin-top: 20rpx;
}
.date-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 12rpx;
}
.date-cell {
  padding: 0;
  width: 100%;
  line-height: 72rpx;
  height: 72rpx;
  border-radius: 14rpx;
  background: #f1f5f4;
  color: #3c5849;
}
.date-cell.selected {
  background: #16846b;
  color: white;
  font-weight: 700;
}
.delete-rule {
  color: #ad493e;
}
.delete-confirm {
  border-color: #e6b7ac;
}
.confirm-delete {
  margin-top: 0;
}
</style>
