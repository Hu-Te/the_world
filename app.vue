<template>
  <NuxtPage />
</template>

<style>
html,
body,
#__nuxt {
  margin: 0;
  height: 100%;
  background: #050608;
  color: #f4f6fa;
  overflow: hidden;
}

::view-transition-old(project-focus),
::view-transition-new(project-focus) {
  animation-duration: 700ms;
  animation-timing-function: cubic-bezier(0.16, 1, 0.3, 1);
}
</style>
