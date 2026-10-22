# Naprawa strony Urbex Polska

Strona główna nadal pokazuje pusty szablon, a nagłówek linkuje do podstron, które nie istnieją (stąd błędy). Plan: dokończyć brakujące strony, żeby portal działał od początku do końca.

## Co zostanie zrobione

1. **Strona główna (/)** – nagłówek, pełnoekranowa mapa Polski z zatwierdzonymi miejscami, wyszukiwarka po tytule, filtr „tylko z zagrożeniami”, lista miejsc obok mapy.
2. **Logowanie / rejestracja (/auth)** – e-mail + hasło. Login „Owner” / hasło właściciela działa (zamieniane na konto owner@urbexpolska.pl).
3. **Dodaj miejsce (/dodaj)** – tylko dla zalogowanych: tytuł, opis, zagrożenia, punkt zaznaczany kliknięciem na mapie, zdjęcia. Trafia do zatwierdzenia przez admina.
4. **Strona miejsca (/miejsce/:id)** – zdjęcia, opis, mapa, zagrożenia, komentarze z opcją „byłem tutaj” i „zgłaszam zagrożenie”. Admin może anulować zagrożenie, usunąć zdjęcie lub miejsce.
5. **Profil (/profil/:id)** – odznaki, liczba postów i zdjęć, pozycja w rankingu, lista miejsc, przycisk „napisz wiadomość”. Owner nadaje odznaki i rolę admina, admin może wysłać wniosek o bana.
6. **Skrzynka (/skrzynka)** – odebrane i wysłane wiadomości.
7. **Ranking (/ranking)** – wszyscy użytkownicy według punktów (miejsca + zdjęcia).
8. **Panel (/panel)** – admin: zatwierdzanie/odrzucanie miejsc; owner: dodatkowo wnioski o bana i zarządzanie rolami.
9. Polskie tytuły i opisy stron, powiadomienia, polski ekran „nie znaleziono”.

## Szczegóły techniczne

- Nowe pliki tras: `index.tsx` (przepisany), `auth.tsx`, `dodaj.tsx`, `miejsce.$id.tsx`, `profil.$id.tsx`, `skrzynka.tsx`, `ranking.tsx`, `panel.tsx`.
- `__root.tsx`: `lang="pl"`, link do fontów Oswald/Barlow, `<Toaster />`, polskie meta.
- Naprawa błędów typów w `Header.tsx` (znikną po utworzeniu tras) i `MapView.tsx` (zależności `useEffect`).
- Dane przez istniejące tabele i RLS; operacje owner/admin przez istniejące funkcje w `admin.functions.ts`. Zdjęcia do koszyka `urbex`, wyświetlane przez `/api/public/photo/$`.
- Weryfikacja: build bez błędów, test w przeglądarce – rejestracja, dodanie miejsca, zatwierdzenie w panelu, pojawienie się pinezki na mapie.
