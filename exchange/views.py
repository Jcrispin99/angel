from django.contrib.auth import authenticate, login as auth_login, logout as auth_logout
from django.core.exceptions import ValidationError
from django.db import transaction
from django.http import JsonResponse
from django.middleware.csrf import get_token
from . import forms, services
from .http import endpoint
from .models import Event, Participant, User
from .presentation import event_data, state_data


def ok():
    return JsonResponse({"ok": True})


@endpoint("GET", public=True)
def session(request, data):
    return JsonResponse({"csrfToken": get_token(request), "authenticated": request.user.is_authenticated,
                         "event": event_data(Event.objects.get(pk=1))})


@endpoint(public=True)
@transaction.atomic
def register(request, data):
    services.registration_open()
    values = forms.validated(forms.RegistrationForm, data)
    services.require(not User.objects.filter(username=values["dni"]).exists(), "Este DNI ya está registrado. Usa la opción de ingreso correspondiente.")
    user = User.objects.create_user(username=values["dni"], password=None, first_name=values["first_name"], last_name=values["last_name"])
    Participant.objects.create(user=user)
    auth_login(request, user)
    return JsonResponse({"ok": True}, status=201)


@endpoint(public=True)
def login(request, data):
    values = forms.validated(forms.LoginForm, data)
    user = authenticate(request, username=values["username"].lower(), password=values["password"])
    if user is None or not user.is_staff:
        raise ValidationError("Usuario o contraseña incorrectos.")
    auth_login(request, user)
    return ok()


@endpoint(public=True)
def worker_login(request, data):
    values = forms.validated(forms.DniForm, data)
    user = User.objects.filter(username=values["dni"], is_active=True, is_staff=False, is_superuser=False).first()
    services.require(user is not None, "No se encontró un trabajador habilitado con ese DNI. Si eres administrador, usa usuario y contraseña.")
    auth_login(request, user)
    return ok()


@endpoint()
def logout(request, data):
    auth_logout(request)
    return ok()


@endpoint("GET")
def state(request, data):
    return JsonResponse(state_data(request.user))


@endpoint()
def gifts(request, data):
    services.save_gifts(request.user, data.get("gifts"), request.FILES)
    return ok()


@endpoint(staff=True)
def draw_preview(request, data):
    services.preview_draw(forms.validated(forms.DrawPreviewForm, data)["everyone"])
    return ok()


@endpoint(staff=True)
def draw_publish(request, data):
    services.publish_draw()
    return ok()


@endpoint(staff=True)
def add_draw_rule(request, data):
    services.add_draw_rule(forms.validated(forms.DrawRuleForm, data))
    return ok()


@endpoint(staff=True)
def remove_draw_rule(request, data):
    services.remove_draw_rule(forms.validated(forms.RecordForm, data))
    return ok()


@endpoint(staff=True)
def approve_participant(request, data):
    services.approve_participant(forms.validated(forms.ApprovalForm, data))
    return ok()


@endpoint(staff=True)
def reject_participant(request, data):
    services.reject_participant(forms.validated(forms.RecordForm, data))
    return ok()


@endpoint()
def categories(request, data):
    services.create_category(request.user, forms.validated(forms.CategoryForm, data))
    return JsonResponse({"ok": True}, status=201)


@endpoint(staff=True)
def approve_category(request, data):
    services.approve_category(forms.validated(forms.ApprovalForm, data))
    return ok()


@endpoint()
def nominate(request, data):
    services.nominate(request.user, forms.validated(forms.NominationForm, data))
    return ok()


@endpoint(staff=True)
def event(request, data):
    services.change_event(forms.validated(forms.EventActionForm, data)["action"])
    return ok()


@endpoint(staff=True)
@transaction.atomic
def settings(request, data):
    services.registration_open()
    values = forms.validated(forms.EventSettingsForm, data)
    Event.objects.filter(pk=1).update(**values)
    return ok()
