<template>
  <!-- 根组件 - 仅包含路由视图，含淡入淡出过渡 -->
  <router-view v-slot="{ Component }">
    <Transition name="fade" mode="out-in">
      <component :is="Component" />
    </Transition>
  </router-view>
</template>

<script setup>
// App 根组件，路由出口
// 页面级布局和导航由各视图组件自行管理
</script>
