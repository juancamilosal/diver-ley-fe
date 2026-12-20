// Package auth maneja las claves y las sesiones (JWT).
package auth

import (
	"crypto/rand"
	"errors"
	"math/big"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"golang.org/x/crypto/bcrypt"
)

// Roles de usuario.
const (
	RolAdmin       = "admin"
	RolColaborador = "colaborador"
)

// DuracionSesion es lo que dura una sesión antes de pedir ingresar otra vez.
const DuracionSesion = 7 * 24 * time.Hour

// Sesion son los datos que viajan dentro del token.
type Sesion struct {
	UsuarioID string `json:"sub"`
	EmpresaID string `json:"emp"`
	Rol       string `json:"rol"`
	jwt.RegisteredClaims
}

// Firmador emite y valida tokens con una llave secreta.
type Firmador struct {
	llave []byte
}

func NuevoFirmador(secreto string) *Firmador {
	return &Firmador{llave: []byte(secreto)}
}

func (f *Firmador) Emitir(usuarioID, empresaID, rol string, ahora time.Time) (string, error) {
	s := Sesion{
		UsuarioID: usuarioID,
		EmpresaID: empresaID,
		Rol:       rol,
		RegisteredClaims: jwt.RegisteredClaims{
			Subject:   usuarioID,
			IssuedAt:  jwt.NewNumericDate(ahora),
			ExpiresAt: jwt.NewNumericDate(ahora.Add(DuracionSesion)),
		},
	}
	return jwt.NewWithClaims(jwt.SigningMethodHS256, s).SignedString(f.llave)
}

var ErrTokenInvalido = errors.New("sesión inválida o vencida")

func (f *Firmador) Validar(token string) (*Sesion, error) {
	var s Sesion
	t, err := jwt.ParseWithClaims(token, &s, func(t *jwt.Token) (any, error) {
		return f.llave, nil
	}, jwt.WithValidMethods([]string{jwt.SigningMethodHS256.Alg()}))
	if err != nil || !t.Valid || s.UsuarioID == "" {
		return nil, ErrTokenInvalido
	}
	return &s, nil
}

// HashClave guarda la clave con bcrypt.
func HashClave(clave string) (string, error) {
	h, err := bcrypt.GenerateFromPassword([]byte(clave), bcrypt.DefaultCost)
	return string(h), err
}

func ClaveCorrecta(hash, clave string) bool {
	return bcrypt.CompareHashAndPassword([]byte(hash), []byte(clave)) == nil
}

// Sin letras que se confunden (0/O, 1/I/l).
const alfabetoClave = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"
const alfabetoCodigo = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"

func aleatorio(alfabeto string, n int) string {
	b := make([]byte, n)
	max := big.NewInt(int64(len(alfabeto)))
	for i := range b {
		k, err := rand.Int(rand.Reader, max)
		if err != nil {
			panic(err)
		}
		b[i] = alfabeto[k.Int64()]
	}
	return string(b)
}

// ClaveTemporal genera la clave inicial de un colaborador.
func ClaveTemporal() string { return aleatorio(alfabetoClave, 10) }

// CodigoEmpresa genera el código con el que entran los colaboradores.
func CodigoEmpresa() string { return aleatorio(alfabetoCodigo, 6) }
