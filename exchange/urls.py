from django.urls import path
from . import views

urlpatterns = [
    path("worker-login", views.worker_login), path("session", views.session), path("register", views.register), path("login", views.login),
    path("logout", views.logout), path("state", views.state), path("gifts", views.gifts),
    path("draw", views.draw), path("approve-participant", views.approve_participant),
    path("reject-participant", views.reject_participant),
    path("categories", views.categories), path("approve-category", views.approve_category),
    path("nominate", views.nominate), path("event", views.event),
    path("settings", views.settings),
]
