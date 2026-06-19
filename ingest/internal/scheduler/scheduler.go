package scheduler

import (
	"log/slog"

	"github.com/robfig/cron/v3"
)

type JobSubmitter interface {
	Submit(jobType string, payload map[string]string)
}

type Scheduler struct {
	cron      *cron.Cron
	submitter JobSubmitter
}

func New(submitter JobSubmitter) *Scheduler {
	return &Scheduler{
		cron:      cron.New(cron.WithParser(cron.NewParser(cron.Minute | cron.Hour | cron.Dom | cron.Month | cron.Dow))),
		submitter: submitter,
	}
}

func (s *Scheduler) Start() {
	schedules := []struct {
		expr string
		name string
		desc string
	}{
		{"0 */6 * * *", "agmarknet", "every 6 hours"},
		{"0 */6 * * *", "imd", "every 6 hours"},
		{"0 0 */2 * *", "nasa", "every 2 days"},
		{"0 0 1 * *", "cdi_recompute", "monthly"},
	}

	for _, sch := range schedules {
		name := sch.name
		expr := sch.expr
		desc := sch.desc

		_, err := s.cron.AddFunc(expr, func() {
			slog.Info("scheduler triggering pipeline", "pipeline", name, "schedule", desc)
			s.submitter.Submit(name, nil)
		})
		if err != nil {
			slog.Error("failed to register cron job", "pipeline", name, "error", err)
			continue
		}
		slog.Info("scheduler registered", "pipeline", name, "expression", expr)
	}

	s.cron.Start()
	slog.Info("scheduler started with registered pipelines")
}

func (s *Scheduler) Stop() {
	ctx := s.cron.Stop()
	<-ctx.Done()
	slog.Info("scheduler stopped")
}
