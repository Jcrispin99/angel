from django import forms
from django.core.exceptions import ValidationError
from .models import User


def validated(form_type, data):
    form = form_type(data)
    if not form.is_valid():
        messages = [f"{form.fields[field].label}: {' '.join(errors)}" for field, errors in form.errors.items() if field in form.fields]
        messages.extend(form.non_field_errors())
        raise ValidationError(messages)
    return form.cleaned_data


class DniForm(forms.Form):
    dni = forms.RegexField(regex=r"^[0-9]{8}$", label="DNI", min_length=8, max_length=8,
                           error_messages={"invalid": "Ingresa exactamente 8 dígitos."})


class PersonNameField(forms.CharField):
    def to_python(self, value):
        return " ".join(super().to_python(value).split())


class RegistrationForm(DniForm):
    first_name = PersonNameField(label="Nombres", max_length=80)
    last_name = PersonNameField(label="Apellidos", max_length=80)


class LoginForm(forms.Form):
    username = forms.CharField(label="Usuario", max_length=150)
    password = forms.CharField(label="Contraseña", strip=False, max_length=128)


class GiftForm(forms.Form):
    title = forms.CharField(label="Regalo", max_length=100)
    description = forms.CharField(label="Detalles", max_length=300, required=False)
    url = forms.URLField(label="Enlace", max_length=1000, required=False)
    price = forms.DecimalField(label="Monto", max_digits=8, decimal_places=2, min_value=0, required=False)
    remove_image = forms.BooleanField(required=False)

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


class RecordForm(forms.Form):
    id = forms.IntegerField(min_value=1)


class DrawRuleForm(forms.Form):
    kind = forms.ChoiceField(choices=[("avoid", "No deben tocarse"), ("force", "Debe regalarle a")])
    giver_id = forms.IntegerField(min_value=1)
    receiver_id = forms.IntegerField(min_value=1)


class DrawPreviewForm(forms.Form):
    everyone = forms.BooleanField(required=False)


class ApprovalForm(RecordForm):
    approved = forms.BooleanField(required=False)


class NominationForm(forms.Form):
    category_id = forms.IntegerField(min_value=1)
    participant_id = forms.IntegerField(min_value=1)


class EventSettingsForm(forms.Form):
    name = forms.CharField(label="Nombre", max_length=100)
    exchange_date = forms.DateField(label="Fecha", required=False)
    budget = forms.DecimalField(label="Presupuesto", max_digits=8, decimal_places=2, min_value=0)


class EventActionForm(forms.Form):
    action = forms.CharField(label="Acción", max_length=40)
