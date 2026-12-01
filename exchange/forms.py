from django import forms
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.validators import UnicodeUsernameValidator
from django.core.exceptions import ValidationError
from .models import User


def validated(form_type, data):
    form = form_type(data)
    if not form.is_valid():
        messages = [f"{form.fields[field].label}: {' '.join(errors)}" for field, errors in form.errors.items() if field in form.fields]
        messages.extend(form.non_field_errors())
        raise ValidationError(messages)
    return form.cleaned_data


class RegistrationForm(forms.Form):
    username = forms.CharField(label="Usuario", max_length=150, validators=[UnicodeUsernameValidator()])
    name = forms.CharField(label="Nombre completo", max_length=150)
    email = forms.EmailField(label="Correo", max_length=254)
    password = forms.CharField(label="Contraseña", strip=False, max_length=128)
    password_confirm = forms.CharField(label="Confirmación", strip=False, max_length=128)

    def clean_username(self):
        return self.unique_account_field("username")

    def clean_email(self):
        return self.unique_account_field("email")

    def unique_account_field(self, field):
        value = self.cleaned_data[field].lower()
        if User.objects.filter(**{f"{field}__iexact": value}).exists():
            raise ValidationError("Ya está registrado.")
        return value

    def clean(self):
        data = super().clean()
        if self.errors:
            return data
        if data["password"] != data["password_confirm"]:
            raise ValidationError("Las contraseñas no coinciden.")
        validate_password(data["password"], User(username=data["username"], email=data["email"], first_name=data["name"]))
        return data


class LoginForm(forms.Form):
    username = forms.CharField(label="Usuario", max_length=150)
    password = forms.CharField(label="Contraseña", strip=False, max_length=128)


class GiftForm(forms.Form):
    title = forms.CharField(label="Regalo", max_length=100)
    description = forms.CharField(label="Detalles", max_length=300, required=False)
    url = forms.URLField(label="Enlace", max_length=1000, required=False)

    def clean_url(self):
        url = self.cleaned_data["url"]
        if url and not url.startswith(("https://", "http://")):
            raise ValidationError("Usa un enlace http o https.")
        return url


class CategoryForm(forms.Form):
    title = forms.CharField(label="Categoría", max_length=80)

    def clean_title(self):
        title = " ".join(self.cleaned_data["title"].split())
        from .models import Category
        if Category.objects.filter(title_key=title.casefold()).exists():
            raise ValidationError("Esta categoría ya existe.")
        return title


class ApprovalForm(forms.Form):
    id = forms.IntegerField(min_value=1)
    approved = forms.BooleanField(required=False)


class NominationForm(forms.Form):
    category_id = forms.IntegerField(min_value=1)
    participant_id = forms.IntegerField(min_value=1)


class VoteForm(forms.Form):
    nomination_id = forms.IntegerField(min_value=1)


class EventSettingsForm(forms.Form):
    name = forms.CharField(label="Nombre", max_length=100)
    exchange_date = forms.DateField(label="Fecha", required=False)
    budget = forms.DecimalField(label="Presupuesto", max_digits=8, decimal_places=2, min_value=0)


class EventActionForm(forms.Form):
    action = forms.CharField(label="Acción", max_length=40)
