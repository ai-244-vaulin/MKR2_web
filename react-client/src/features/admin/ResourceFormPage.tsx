import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useBlocker, useNavigate, useParams } from 'react-router';
import { useUiPreferences } from '../../app/UiPreferencesContext';
import {
  useCreateResourceMutation,
  useGetCategoriesQuery,
  useGetResourceByIdQuery,
  useLazyGetResourceByIdQuery,
  useUpdateResourceMutation,
} from '../../shared/api/shopApi';
import type { Resource } from '../../shared/types/domain';
import { useDocumentTitle } from '../../shared/hooks/useDocumentTitle';
import { formatMinorToUah } from '../../shared/utils/money';
import { extractNormalizedApiError } from '../../shared/utils/errors';
import { StatusPanel } from '../../shared/ui/StatusPanel';
import { ProductFormFields, type FieldRefMap } from './ProductFormFields';
import {
  areFormValuesEqual,
  EMPTY_PRODUCT_FORM,
  FIELD_ORDER,
  mapServerFieldsToFormKeys,
  resourceToFormValues,
  validateProductForm,
  type FormFieldKey,
  type ProductFormValues,
} from './validateProductForm';

const FALLBACK_CATEGORIES = [
  { id: 'cat-01', name: 'Побут' },
  { id: 'cat-02', name: 'Навчання' },
  { id: 'cat-03', name: 'Дозвілля' },
];

export function ResourceFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();
  const { demoRole, setDemoRole } = useUiPreferences();

  useDocumentTitle(isEditMode ? `Редагування товару ${id}` : 'Новий товар');

  const { data: categoriesData } = useGetCategoriesQuery();
  const {
    data: existingResource,
    isLoading: isResourceLoading,
    error: resourceLoadError,
    refetch: refetchExisting,
  } = useGetResourceByIdQuery(id ?? '', { skip: !isEditMode || !id });

  const [fetchLatestResource, { isFetching: isRefreshingConflict }] = useLazyGetResourceByIdQuery();
  const [createResource, { isLoading: isCreating }] = useCreateResourceMutation();
  const [updateResource, { isLoading: isUpdating }] = useUpdateResourceMutation();

  const [values, setValues] = useState<ProductFormValues>(EMPTY_PRODUCT_FORM);
  const [baseline, setBaseline] = useState<ProductFormValues>(EMPTY_PRODUCT_FORM);
  const [expectedVersion, setExpectedVersion] = useState<number>(1);
  const [initializedForId, setInitializedForId] = useState<string | null>(null);

  const [fieldErrors, setFieldErrors] = useState<Partial<Record<FormFieldKey, string>>>({});
  const [generalError, setGeneralError] = useState<{ code: string; message: string } | null>(null);
  const [versionConflict, setVersionConflict] = useState<{
    message: string;
    latestServerResource: Resource | null;
  } | null>(null);

  // Рефи полів використовуємо лише при submit, щоб перевести фокус на перше невалідне поле
  const fieldRefs = useRef<FieldRefMap>({});
  const isSavedNavigationRef = useRef<boolean>(false);

  useEffect(() => {
    if (isEditMode && existingResource && initializedForId !== existingResource.id) {
      const initial = resourceToFormValues(existingResource);
      isSavedNavigationRef.current = false;
      setValues(initial);
      setBaseline(initial);
      setExpectedVersion(existingResource.version);
      setInitializedForId(existingResource.id);
      setFieldErrors({});
      setGeneralError(null);
      setVersionConflict(null);
      return;
    }
    if (!isEditMode && initializedForId !== '__create__') {
      const firstCategory = categoriesData?.items[0]?.id ?? 'cat-01';
      const initialCreate = { ...EMPTY_PRODUCT_FORM, categoryId: firstCategory };
      isSavedNavigationRef.current = false;
      setValues(initialCreate);
      setBaseline(initialCreate);
      setInitializedForId('__create__');
      setFieldErrors({});
      setGeneralError(null);
      setVersionConflict(null);
    }
  }, [isEditMode, existingResource, initializedForId, categoriesData]);

  const isDirty = useMemo(() => {
    if (isSavedNavigationRef.current) return false;
    return !areFormValuesEqual(values, baseline);
  }, [values, baseline]);

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !isSavedNavigationRef.current &&
      demoRole === 'editor' &&
      isDirty &&
      currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    if (demoRole !== 'editor' || !isDirty) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [demoRole, isDirty]);

  const focusFirstInvalidField = (errorsMap: Partial<Record<FormFieldKey, string>>) => {
    for (const key of FIELD_ORDER) {
      if (errorsMap[key]) {
        fieldRefs.current[key]?.focus();
        break;
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneralError(null);

    const { errors, payload } = validateProductForm(values);
    if (!payload) {
      setFieldErrors(errors);
      focusFirstInvalidField(errors);
      return;
    }

    setFieldErrors({});
    try {
      const saved =
        isEditMode && id
          ? await updateResource({ id, expectedVersion, ...payload }).unwrap()
          : await createResource(payload).unwrap();

      isSavedNavigationRef.current = true;
      setBaseline(resourceToFormValues(saved));
      navigate(`/resources/${saved.id}`);
    } catch (err) {
      const normalized = extractNormalizedApiError(err);
      if (normalized.status === 409 && normalized.code === 'VERSION_CONFLICT') {
        const msg = normalized.fields.expectedVersion
          ? `${normalized.message} (${normalized.fields.expectedVersion})`
          : normalized.message;
        setVersionConflict({ message: msg, latestServerResource: null });
        return;
      }

      const mapped = mapServerFieldsToFormKeys(normalized.fields);
      if (Object.keys(mapped).length > 0) {
        setFieldErrors(mapped);
        focusFirstInvalidField(mapped);
      }
      setGeneralError({ code: normalized.code, message: normalized.message });
    }
  };

  const handleReloadAfterConflict = async () => {
    if (!id) return;
    try {
      const fresh = await fetchLatestResource(id, false).unwrap();
      setExpectedVersion(fresh.version);
      setVersionConflict({
        message: `Завантажено актуальну версію v${fresh.version}. Ваші введені правки збережено у полях нижче.`,
        latestServerResource: fresh,
      });
      setGeneralError(null);
    } catch (err) {
      const normalized = extractNormalizedApiError(err);
      setGeneralError({ code: normalized.code, message: normalized.message });
    }
  };

  const handleApplyServerValues = () => {
    if (!versionConflict?.latestServerResource) return;
    const fresh = versionConflict.latestServerResource;
    const synced = resourceToFormValues(fresh);
    setValues(synced);
    setBaseline(synced);
    setExpectedVersion(fresh.version);
    setVersionConflict(null);
    setFieldErrors({});
  };

  if (demoRole !== 'editor') {
    return (
      <StatusPanel
        variant="warning"
        title="Потрібна навчальна роль Редактор (X-Demo-Role: editor)"
        description="Створення й редагування товарів потребують заголовка X-Demo-Role: editor. Це демонстраційний режим клієнта, а не справжня серверна авторизація."
        code="DEMO_ROLE_REQUIRED"
        actions={
          <>
            <button type="button" className="btn btn-primary" onClick={() => setDemoRole('editor')}>
              Увімкнути навчальну роль Редактор
            </button>
            <Link to="/catalog" className="btn">Повернутися до каталогу</Link>
          </>
        }
      />
    );
  }

  if (isEditMode && isResourceLoading) {
    return <StatusPanel variant="loading" title="Завантаження даних товару..." />;
  }

  if (isEditMode && resourceLoadError) {
    const normalized = extractNormalizedApiError(resourceLoadError);
    if (normalized.status === 404 || normalized.code === 'INVALID_ID' || normalized.code === 'NOT_FOUND') {
      return (
        <StatusPanel
          variant="warning"
          title="Товар для редагування не знайдено"
          description={`Запис «${id}» відсутній або має некоректний ID.`}
          code={normalized.code}
          actions={<Link to="/catalog" className="btn btn-primary">Повернутися до каталогу</Link>}
        />
      );
    }
    return (
      <StatusPanel
        variant="error"
        title="Не вдалося завантажити товар"
        description={normalized.message}
        code={normalized.code}
        onRetry={() => refetchExisting()}
      />
    );
  }

  const isSaving = isCreating || isUpdating;
  const getSubmitLabel = () => {
    if (isSaving) return 'Збереження...';
    if (isEditMode) return `Зберегти зміни (expectedVersion: v${expectedVersion})`;
    return 'Створити товар';
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>{isEditMode ? `Редагування товару (${id})` : 'Створення нового товару'}</h1>
          <p className="muted">
            {isEditMode
              ? `Поточна версія для збереження: v${expectedVersion}.`
              : 'Заповніть поля товару, включно з унікальним артикулом (SKU) та брендом.'}
          </p>
        </div>
        <Link to={isEditMode && id ? `/resources/${id}` : '/catalog'} className="btn">
          Скасувати та вийти
        </Link>
      </div>

      {blocker.state === 'blocked' ? (
        <StatusPanel
          variant="warning"
          title="У формі є незбережені зміни"
          description="Підтвердьте вихід зі сторінки без збереження змін."
          actions={
            <>
              <button type="button" className="btn btn-primary" onClick={() => blocker.reset?.()}>
                Залишитися у формі
              </button>
              <button type="button" className="btn btn-danger" onClick={() => blocker.proceed?.()}>
                Вийти без збереження
              </button>
            </>
          }
        />
      ) : null}

      {versionConflict ? (
        <section className="alert alert-warn" role="alert" aria-labelledby="conflict-heading">
          <div className="row-between">
            <h2 id="conflict-heading">Конфлікт версій запису (409 VERSION_CONFLICT)</h2>
            <span className="badge badge-code mono">VERSION_CONFLICT</span>
          </div>
          <p className="muted mt-2">{versionConflict.message}</p>

          {versionConflict.latestServerResource ? (
            <div className="kv-item mt-2">
              <strong>На сервері (v{versionConflict.latestServerResource.version}):</strong>{' '}
              «{versionConflict.latestServerResource.title}» · Ціна:{' '}
              {formatMinorToUah(versionConflict.latestServerResource.priceMinor)} · Залишок:{' '}
              {versionConflict.latestServerResource.available} од. · SKU:{' '}
              <code className="mono">{versionConflict.latestServerResource.details.sku}</code>
            </div>
          ) : null}

          <div className="row mt-2">
            <button
              type="button"
              className="btn btn-primary"
              disabled={isRefreshingConflict}
              onClick={handleReloadAfterConflict}
            >
              {isRefreshingConflict ? 'Завантаження...' : 'Перечитати актуальні дані товару'}
            </button>
            {versionConflict.latestServerResource ? (
              <button type="button" className="btn" onClick={handleApplyServerValues}>
                Підставити серверні значення у поля форми
              </button>
            ) : null}
          </div>
        </section>
      ) : null}

      {generalError ? (
        <StatusPanel
          variant="error"
          title="Не вдалося зберегти товар"
          description={`${generalError.message} Усі введені дані залишено у формі.`}
          code={generalError.code}
        />
      ) : null}

      <form className="card" onSubmit={handleSubmit} noValidate>
        <ProductFormFields
          values={values}
          categories={categoriesData?.items ?? FALLBACK_CATEGORIES}
          fieldErrors={fieldErrors}
          fieldRefs={fieldRefs}
          onChange={(patch) => setValues((prev) => ({ ...prev, ...patch }))}
        />
        <div className="row mt-3">
          <button type="submit" className="btn btn-primary" disabled={isSaving}>
            {getSubmitLabel()}
          </button>
        </div>
      </form>
    </div>
  );
}

export default ResourceFormPage;
