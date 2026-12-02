import json
from functools import wraps
from django.core.exceptions import ObjectDoesNotExist, PermissionDenied, ValidationError
from django.db import IntegrityError
from django.http import JsonResponse


def csrf_failure(request, reason=""):
    return JsonResponse({"error": "La sesión necesita actualizarse. Recarga la página e inténtalo otra vez."}, status=403)


def parse_body(request):
    multipart = request.content_type == "multipart/form-data"
    try:
        data = json.loads((request.POST.get("payload") if multipart else request.body) or b"{}")
    except (ValueError, UnicodeDecodeError):
        raise ValidationError("La solicitud no contiene JSON válido.")
    if not isinstance(data, dict):
        raise ValidationError("La solicitud debe ser un objeto JSON.")
    return data


def access_error(request, public, staff):
    if not public and not request.user.is_authenticated:
        return JsonResponse({"error": "Inicia sesión para continuar."}, status=401)
    if staff and not request.user.is_staff:
        return JsonResponse({"error": "Solo el organizador puede hacer esto."}, status=403)


def handle_request(view, request, data):
    try:
        return view(request, data)
    except ValidationError as error:
        return JsonResponse({"error": " ".join(error.messages)}, status=400)
    except PermissionDenied:
        return JsonResponse({"error": "Tu cuenta debe ser aprobada por el organizador."}, status=403)
    except ObjectDoesNotExist:
        return JsonResponse({"error": "No se encontró el registro solicitado."}, status=404)
    except IntegrityError:
        return JsonResponse({"error": "Ese registro ya existe. Actualiza la página."}, status=409)


def endpoint(method="POST", *, public=False, staff=False):
    def decorate(view):
        @wraps(view)
        def wrapped(request):
            if request.method != method:
                return JsonResponse({"error": "Método no permitido."}, status=405)
            denied = access_error(request, public, staff)
            if denied is not None:
                return denied
            try:
                data = parse_body(request)
            except ValidationError as error:
                return JsonResponse({"error": " ".join(error.messages)}, status=400)
            return handle_request(view, request, data)
        return wrapped
    return decorate
