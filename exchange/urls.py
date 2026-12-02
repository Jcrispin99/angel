from django.urls import path
from . import views

urlpatterns = [
    path("worker-login", views.worker_login), path("session", views.session), path("register", views.register), path("login", views.login),
    path("logout", views.logout), path("state", views.state), path("gifts", views.gifts),
    path("draw-preview", views.draw_preview), path("draw-publish", views.draw_publish),
    path("add-draw-rule", views.add_draw_rule), path("remove-draw-rule", views.remove_draw_rule),
    path("approve-participant", views.approve_participant),
    path("reject-participant", views.reject_participant),
    path("categories", views.categories), path("approve-category", views.approve_category),
    path("nominate", views.nominate), path("event", views.event),
    path("settings", views.settings),
]
