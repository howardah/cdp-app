import { createRouter, createWebHashHistory } from "vue-router";

// Process windows are separate webviews that each load the app from scratch, so
// every view is split out and a window only loads the one it shows.
export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    {
      path: "/",
      component: () => import("./components/StudioShell.vue"),
      children: [
        {
          path: "",
          name: "navigator",
          component: () => import("./components/NavigatorView.vue"),
        },
        {
          path: "recipes",
          name: "recipes",
          component: () => import("./components/RecipesView.vue"),
        },
      ],
    },
    {
      path: "/process/:processId",
      name: "process",
      component: () => import("./components/ProcessView.vue"),
      props: true,
    },
  ],
});
